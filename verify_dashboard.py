"""Run the packaged dashboard script against Python reference cases using Node."""
import json
from pathlib import Path
import subprocess
from backend.simulation import example, portfolio, simulate


def cases():
    for n in range(4, 101):
        graph = example() if n == 4 else portfolio(size=n)
        for target in list(graph)[:2] + [list(graph)[-1]]:
            lender = max(graph.pred[target], key=lambda b: graph[b][target]["weight"], default=None)
            for shock, aid, drop in [(120, 0, 0), (120, 30, 0), (180, 60, 20), (0, 0, 30)]:
                args = [target, shock, lender, aid if lender else 0, drop if n > 4 else 0]
                frames = simulate(graph, *args)
                yield [n, args, [[list(f["capital"].values()), f["losses"]] for f in frames]]


CHECK = """
const fs = require('node:fs'), assert = require('node:assert/strict');
const html = fs.readFileSync('FinShield.html','utf8');
assert.match(html, /value="20" selected/);
const controls = {network:{value:'20'}};
const document = {getElementById:id=>controls[id]??={}};
const checks = JSON.parse(fs.readFileSync(0,'utf8'));
const test = function(){
    assert.equal(banks.length,20);
    assert.equal(failures(run),7);
    for (const [size,args,expected] of checks) {
        assert.deepEqual(simulate(data[size],...args), expected);
    }
    for (let n=4;n<=100;n++){
        el('network').value=[4,20,50,100].includes(n)?String(n):'custom';
        el('custom').value=String(n);
        setup();
        assert.equal(banks.length,n);
        for (const mode of ['all','focus','loss']){
            el('edges').value=mode;
            draw();
            assert.equal(el('plot').innerHTML.match(/data-bank=/g).length,n);
            assert(!/NaN|undefined/.test(el('plot').innerHTML));
        }
    }
    console.log(checks.length,'reference scenarios passed; 97 sizes and 3 filters checked');
};
const script=html.split('<script>')[1].split('</script>')[0];
new Function('document','assert','checks',script+';('+test.toString()+')()')(document,assert,checks);
"""

if __name__ == "__main__":
    subprocess.run(["node", "-e", CHECK], input=json.dumps(list(cases())),
                   cwd=Path(__file__).resolve().parent, text=True, check=True)

