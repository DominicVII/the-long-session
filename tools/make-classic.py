# Builds classic.html from the original game (session.html): the same file, with one handle added so
# Next Gen can open the original's own panels on the same career and keep its clock in step.
import sys, re
src, out = sys.argv[1], sys.argv[2]
s = open(src, encoding='utf-8').read()
close = '})(); /* 20261110bx: main IIFE close'
assert s.count(close) == 1, 'main IIFE close not found'
hook = '\n/* Next Gen bridge: a direct eval inside the game, so the 3D edition can open these panels */\ntry{ window.__ONU_CLASSIC = { ev: function(c){ return eval(c); } }; }catch(e){}\n'
s = s.replace(close, hook + close)
# its career lives in the browser's larger store; the small one is left for the 3D edition's own save
guard = ('<script>window.ONU_EMBED = true;(function(){ try{ var set = Storage.prototype.setItem; Storage.prototype.setItem = function(k, v){ '
         'if(this === window.localStorage && /^longsession/.test(String(k)) && String(v).length > 200000) return; return set.apply(this, arguments); }; }catch(e){} })();</script>')
assert s.count('<head>') >= 1
s = s.replace('<head>', '<head>' + guard, 1)
open(out, 'w', encoding='utf-8').write(s)
print('wrote', out, len(s))
