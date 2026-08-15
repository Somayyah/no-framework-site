const fs = require("fs");
const path = require('path');
const contentDir = process.argv[2] || "/tmp/content-repo";

const chineseSrc = path.join(contentDir, 'chinese-chars.txt');
const chineseOut = "src/html/includes/_chinese.pug"

if (fs.existsSync(chineseSrc)) {
    const content = fs.readFileSync(chineseSrc, 'utf8');
    const chars = fs.readFileSync(chineseSrc, 'utf8')
        .trim().split(/\r?\n/).filter(c => c.trim());

    let pug = `section.chinese\n`;
    pug += `    ul.carousel-track.char-list.characters\n`;

    let items = '';
    for (const c of chars) {
        items += `        li.char: a(href="https://www.archchinese.com/chinese_english_dictionary.html?find=${encodeURIComponent(c)}" target="_blank") ${c}\n`;
    }

    pug += items;
    pug += items; // duplicate for infinite scroll

    fs.writeFileSync(chineseOut, pug);
}


/*
section.chinese
    ul.carousel-track.char-list.characters
        li.char: a(href=`https://www.archchinese.com/chinese_english_dictionary.html?find=你` target="_blank") 你
        li.char: a(href=`https://www.archchinese.com/chinese_english_dictionary.html?find=好` target="_blank") 好

*/