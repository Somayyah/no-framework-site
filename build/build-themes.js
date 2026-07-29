const fs = require("fs");
const yaml = require("js-yaml");

const yamlPath = "src/themes.yaml";
const inputsOut = "src/html/includes/_theme-inputs.pug";
const dropdownOut = "src/html/includes/_theme-dropdown.pug";
const importsOut = "src/sass/_themes-import.scss";

const config = yaml.load(fs.readFileSync(yamlPath, "utf8"));
const themes = config.themes || [];

//
// _theme-inputs.pug — hidden inputs + persistence JS, placed at body level
//
const radioInputs = themes
  .map(
    (t, i) =>
      `input(type="radio" name="theme" id="theme-${t.id}"${i === 0 ? " checked" : ""})`
  )
  .join("\n");

const hasDark = themes.some((t) => t.has_dark);

let inputsPug = radioInputs;

let scriptJs = "";
scriptJs += `script.\n`;
scriptJs += `  (function(){\n`;

// theme persistence
scriptJs += `    var t=document.querySelectorAll('input[name="theme"]');var s=localStorage.getItem('theme');if(s){var x=document.getElementById('theme-'+s);if(x)x.checked=true;}\n`;
scriptJs += `    t.forEach(function(i){i.addEventListener('change',function(){if(i.checked)localStorage.setItem('theme',i.id.replace('theme-',''));})});\n`;

if (hasDark) {
  inputsPug += `\ninput(type="checkbox" id="dark-mode")\n`;
  scriptJs += `    var d=document.getElementById('dark-mode');if(localStorage.getItem('theme-dark')==='1')d.checked=true;d.addEventListener('change',function(){localStorage.setItem('theme-dark',d.checked?'1':'0')});\n`;
}

scriptJs += `  })()`;

inputsPug += "\n" + scriptJs;

fs.writeFileSync(inputsOut, inputsPug);

//
// _theme-dropdown.pug — the <details> panel with labels, placed inside nav
//
const labels = themes
  .map((t) => `      li: label(for="theme-${t.id}") ${t.name}`)
  .join("\n");

const darkLabel = hasDark
  ? `      li: label.dark-toggle(for="dark-mode") Dark Mode`
  : "";

const dropdownPug = `details.theme-picker
  summary Theme
  ul.theme-panel
${labels}
${hasDark ? darkLabel : ""}
`;

fs.writeFileSync(dropdownOut, dropdownPug);

//
// _themes-import.scss
//
const importLines = themes.map((t) => `@forward 'themes/${t.id}/index';`).join("\n");
fs.writeFileSync(importsOut, importLines + "\n");

console.log(
  `Generated theme files (${themes.length} theme(s))`
);
