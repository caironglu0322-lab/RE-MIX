// 展覽版：伺服器的示範模式搬到瀏覽器執行，靜態網站即可使用（取自 server/server.mjs 的 mock()）。
(function(){
let mockId = 0;
const call = (name, args, content = null) => ({choices: [{message: {role: 'assistant', content,
  tool_calls: [{id: 'mock_' + (++mockId), type: 'function', function: {name, arguments: JSON.stringify(args)}}]}}]});
const say = content => ({choices: [{message: {role: 'assistant', content}}]});
function mock(messages) {
  const last = messages[messages.length - 1];
  if (last.role === 'tool') {
    let r = {}; try { r = JSON.parse(last.content); } catch {}
    if (r.error) return say(`（示範模式）工具回報錯誤：${r.error}`);
    if (r.events) {
      if (!r.events.length) return say(`（示範模式）${r.query.region} 在 ${r.query.start_date} 至 ${r.query.end_date} 沒有符合條件的地震。`);
      return say(`（示範模式）${r.query.region} 在 ${r.query.start_date} 至 ${r.query.end_date} 共有 **${r.total}** 起地震，前幾筆：\n` +
        r.events.slice(0, 5).map(e => `- ${e.time_taipei}　M${e.magnitude}　${e.region}（深 ${e.depth_km} km）`).join('\n') +
        '\n\n點上方的地震標籤可以在地球上查看。接上真正的模型後，這裡會是模型自己整理的回答。');
    }
    if (r.results) return r.results.length ? say(`（示範模式）知識庫最相關的是「${r.results[0].title}」：\n\n${r.results[0].text.slice(0, 220)}…（來源：${r.results[0].source}）`) : say('（示範模式）知識庫裡沒有找到相關內容。');
    if (r.shelters) return say(`（示範模式）離 ${r.from.label} 最近的避難處所：\n` + r.shelters.slice(0, 3).map(s => `- ${s.name}（直線 ${s.straight_km} km）`).join('\n') + '\n\n要規劃步行路線可以到「避難」頁。');
    return say('（示範模式）完成。');
  }
  const q = String(last.content || '');
  if (/避難|收容|躲/.test(q)) return call('find_nearest_shelters', {address: '台北車站', limit: 3}, '（示範模式）先以台北車站為例：');
  if (/最近|今天|這週|一週|本週|最大|天|月/.test(q) && /地震/.test(q)) {
    const days = /30|一個月|月/.test(q) ? 30 : /今天|24/.test(q) ? 1 : 7;
    const d = new Date(Date.now() - days * 864e5 + 8 * 36e5).toISOString().slice(0, 10);
    return call('search_earthquakes', {start_date: d, region: /台灣|臺灣/.test(q) ? 'taiwan' : 'global', order_by: /最大/.test(q) ? 'magnitude' : 'time',
      min_magnitude: /台灣|臺灣/.test(q) ? 3 : 4.5, limit: 8});
  }
  return call('search_knowledge', {query: q, top_k: 2});
}
window.QUAKE_MOCK = mock;
})();
