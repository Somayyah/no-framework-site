#!/bin/bash
set -e
shopt -s nullglob
export PATH="$HOME/.bun/bin:$HOME/go/bin:$PATH"
SRC="src"
PUBLIC="public"
GHRepo="https://www.github.com/somayyah/content.git"
TMP_REPO="/tmp/content-repo"

if [ -d "$PUBLIC" ]; then
	echo "Clearing public/"
	rm -rf $PUBLIC
fi
echo "Starting build..."
for toplevel in portal posts projects side-ventures tags; do
	mkdir -p $PUBLIC/$toplevel/
done

# Clone content repo early — needed by build-site-config for GPG key
if [ -d "$TMP_REPO" ]; then
	echo "Updating existing content repository"
	cd "$TMP_REPO" && git pull && cd -
else
	echo "Cloning content repository"
	git clone "$GHRepo" "$TMP_REPO"
fi

echo "Generating theme controls from themes.yaml..."
bun build/build-themes.js
echo "Generating site config from site.yaml..."
bun build/build-site-config.js "$TMP_REPO"
echo "Compiling SASS..."
bun x sass "$SRC/sass/main.scss" "$PUBLIC/css/main.css" --no-source-map
bun x sass "$SRC/sass/deadbeef-fonts.scss" "$PUBLIC/css/deadbeef-fonts.css" --no-source-map
echo "Compiling Pug templates..."
for i in side-ventures portal posts projects; do
	# Process MD files into HTML via Pug
	for file in "${TMP_REPO}"/"${i}"/*; do
		DEST="${PUBLIC}/${i}/"
		bun build/MD2HTML.js "${file}" "${DEST}"
	done
done
# Render main pages
bun x pug-cli "$SRC/index.pug" --pretty --out "$PUBLIC"
bun x pug-cli "$SRC/404.pug" --pretty --out "$PUBLIC"

# Copy tags.json and generate tag pages
cp "$TMP_REPO/tags.json" "$PUBLIC/tags/"
echo "Generating tag pages..."
bun build/build-tags.js "$TMP_REPO"

# Generate category listings
bun build/build.js "$TMP_REPO"

# Generate RSS feed
echo "Generating RSS feed..."
bun build/build-rss.js "$TMP_REPO"

echo "Copying assets..."
rsync -a "$TMP_REPO/assets/" "$PUBLIC/"
rsync -a "src/assets/" "$PUBLIC/"

# Clean up unused fonts
rm -f "$PUBLIC/fonts/Realistic Nature.otf"
rm -f "$PUBLIC/fonts/famous_college/Famous College Italic.ttf"
rm -f "$PUBLIC/fonts/famous_college/Famous College Italic.otf"
rm -f "$PUBLIC/fonts/famous_college/Famous College.ttf"

echo "Copying robots.txt..."
cp robots.txt "$PUBLIC/"

echo "Build complete!"
python3 -m http.server 8000 -d public/
