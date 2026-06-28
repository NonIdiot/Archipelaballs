#!/bin/sh
#html-minifier --collapse-whitespace --remove-comments --remove-optional-tags --remove-script-type-attributes --remove-tag-whitespace --use-short-doctype --minify-css false www/index.html -o /tmp/1.html
minify --html-keep-default-attrvals www/index.html -o /tmp/1.html
esbuild www/index.js --bundle --outfile=/tmp/1.js
head -n-1 /tmp/1.js | tail -n+2 | sed 's/[(][)] *[=][>]/_=>/g' > /tmp/2.js
terser --compress --mangle --module -o /tmp/3.js -- /tmp/2.js
sed -i -e 's/➔/\\u2794/g' -e 's/void 0/[]._/g' -e 's/void //g' -e 's/;$//' /tmp/3.js
sed -i -e 's/[<]script[^>]*[>]/<script>xXxXxX/' /tmp/1.html
python -c 'print(open("/tmp/1.html").read().replace("xXxXxX",open("/tmp/3.js").read()),end="")' > minified.html
rm /tmp/1.js /tmp/2.js /tmp/3.js /tmp/1.html
