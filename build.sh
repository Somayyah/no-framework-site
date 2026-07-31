#!/bin/bash
set -e
shopt -s nullglob
export PATH="$HOME/.bun/bin:$HOME/go/bin:$PATH"
SRC="src"
PUBLIC="public"
GHRepo="https://www.github.com/somayyah/content.git"
TMP_REPO="/tmp/content-repo"
FORCE=false
[[ "$1" == "--force" ]] && FORCE=true

if [ -d "$PUBLIC" ]; then
	echo "Clearing public/"
	rm -rf $PUBLIC
fi
echo "Starting build..."
for toplevel in portal posts projects side-ventures tags; do
	mkdir -p $PUBLIC/$toplevel/
done

# Clone content repo early
if [ -d "$TMP_REPO" ]; then
	echo "Updating existing content repository"
	cd "$TMP_REPO" && git pull && cd -
else
	echo "Cloning content repository"
	git clone "$GHRepo" "$TMP_REPO"
fi

echo "Generating site config from site.yaml..."
bun build/build-site-config.js "$TMP_REPO"
echo "Compiling SASS..."
mkdir -p "$PUBLIC/css"
bun x sass "$SRC/sass/main.scss" "$PUBLIC/css/main.css" --no-source-map
echo "Compiling Pug templates..."
for i in side-ventures portal posts projects; do
	for file in "${TMP_REPO}"/"${i}"/*; do
		DEST="${PUBLIC}/${i}/"
		bun build/MD2HTML.js "${file}" "${DEST}"
	done
done
# Main pages: only compile if they don't exist (protect visual edits)
if $FORCE || [ ! -f "$PUBLIC/index.html" ]; then
	bun x pug-cli "$SRC/index.pug" --pretty --out "$PUBLIC"
	echo "  index.html"
else
	echo "  index.html (skipped — use --force to regenerate)"
fi
if [ ! -f "$PUBLIC/404.html" ]; then
	bun x pug-cli "$SRC/404.pug" --pretty --out "$PUBLIC"
fi

cp "$TMP_REPO/tags.json" "$PUBLIC/tags/"
echo "Generating tag pages..."
bun build/build-tags.js "$TMP_REPO"
bun build/build.js "$TMP_REPO"
echo "Generating RSS feed..."
bun build/build-rss.js "$TMP_REPO"

echo "Copying assets..."
rsync -a "$TMP_REPO/assets/" "$PUBLIC/"
rsync -a "src/assets/" "$PUBLIC/"

rm -f "$PUBLIC/fonts/Realistic Nature.otf"
rm -f "$PUBLIC/fonts/famous_college/Famous College Italic.ttf"
rm -f "$PUBLIC/fonts/famous_college/Famous College Italic.otf"
rm -f "$PUBLIC/fonts/famous_college/Famous College.ttf"

echo "Copying robots.txt..."
cp robots.txt "$PUBLIC/"

echo "Build complete! Serving on http://localhost:8000"

python3 -m http.server 8000 -d public/ &
SERVER_PID=$!

bun x sass --watch "$SRC/sass/main.scss:$PUBLIC/css/main.css" --no-source-map &
SASS_PID=$!

trap "kill $SERVER_PID $SASS_PID 2>/dev/null; exit" INT TERM

wait
