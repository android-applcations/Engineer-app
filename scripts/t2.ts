import { sym } from '../src/engine/symbolic';
const n = sym.R.parse('(((x)^(2))-(5*x))+6-(0)').transform((x:any)=>x.isParenthesisNode?x.content:x);
console.log(n.toString(), n.type, n.fn, n.args.map((a:any)=>a.toString()));
console.log(sym.qpoly(n,'x'));
const a0=n.args[0]; console.log(a0.toString(), sym.qpoly(a0,'x'));
const a00=a0.args[0]; console.log(a00.toString(), a00.type, a00.fn, a00.args.map((a:any)=>a.type+':'+a.toString()));
console.log(sym.qpoly(a00.args[0],'x'))
