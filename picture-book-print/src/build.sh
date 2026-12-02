#!/bin/sh
# 組合成單一 HTML：版面 + 原繪本的資料與小籽角色 + 印刷版頁面
cd "$(dirname "$0")"
{ cat head.html; echo "<script>(function(){'use strict';"; cat shared.js book.js; echo "})();</script>"; } > ../a5-print.html
