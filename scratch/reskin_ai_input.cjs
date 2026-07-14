const fs = require('fs');
const path = require('path');

const filePath = 'c:\\Users\\robbi\\Downloads\\senrei (1)\\src\\components\\AITransactionInput.tsx';
let content = fs.readFileSync(filePath, 'utf8');

// Replacements:
// 1. Initial form state
content = content.replace(/text-\[#bef264\]/g, 'text-emerald-800');
content = content.replace(/#bef264/g, '#065f46');
content = content.replace(/bg-slate-950\/80 border border-slate-800\/80/g, 'bg-slate-50 border border-slate-200');
content = content.replace(/text-slate-100 placeholder/g, 'text-slate-900 placeholder');
content = content.replace(/text-slate-950/g, 'text-white');
content = content.replace(/fill-slate-950/g, 'fill-white');

// 2. Parse Result Container
content = content.replace(/bg-slate-950\/40 p-4 rounded-2xl border border-teal-500\/10/g, 'bg-slate-50 p-4 rounded-2xl border border-slate-200 shadow-sm');
content = content.replace(/text-teal-400 flex items-center gap-1 bg-teal-500\/10 px-2 py-0\.5 rounded-md border border-teal-500\/20/g, 'text-emerald-850 flex items-center gap-1 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-100');
content = content.replace(/bg-slate-900 border border-slate-800/g, 'bg-white border border-slate-200 text-slate-800');
content = content.replace(/focus:ring-teal-500/g, 'focus:ring-emerald-800/40');
content = content.replace(/text-slate-100/g, 'text-slate-900');
content = content.replace(/text-slate-400 font-bold/g, 'text-slate-505 font-bold');
content = content.replace(/text-slate-400/g, 'text-slate-500');
content = content.replace(/text-slate-500/g, 'text-slate-600');

// 3. Warning Alert
content = content.replace(/bg-amber-500\/10 border border-amber-500\/20 text-\[10px\] text-amber-300/g, 'bg-amber-50 border border-amber-200 text-[10px] text-amber-805');

// 4. Semantic Breakdown Area
content = content.replace(/bg-slate-950 border border-slate-800/g, 'bg-white border border-slate-200');
content = content.replace(/border-b border-slate-900/g, 'border-b border-slate-100');
content = content.replace(/text-teal-400/g, 'text-emerald-855');
content = content.replace(/bg-teal-500\/10 border border-teal-500\/20/g, 'bg-emerald-50 border border-emerald-100');
content = content.replace(/bg-slate-900\/60 p-2 rounded-xl border border-slate-800\/50/g, 'bg-slate-50 p-2 rounded-xl border border-slate-150');
content = content.replace(/text-teal-300/g, 'text-emerald-800');
content = content.replace(/text-slate-200/g, 'text-slate-800');
content = content.replace(/text-cyan-300/g, 'text-cyan-800');
content = content.replace(/text-amber-300/g, 'text-amber-800');
content = content.replace(/text-emerald-300/g, 'text-emerald-800');
content = content.replace(/text-fuchsia-300/g, 'text-fuchsia-800');
content = content.replace(/bg-slate-900\/40 border border-slate-800\/30/g, 'bg-slate-50 border border-slate-150');
content = content.replace(/text-slate-300/g, 'text-slate-700');

// 5. Actions Footer
content = content.replace(/border-slate-700 hover:bg-slate-900\/60/g, 'border-slate-200 hover:bg-slate-100');
content = content.replace(/bg-teal-500 text-white font-bold text-xs hover:bg-teal-400/g, 'bg-emerald-800 text-white font-bold text-xs hover:bg-emerald-700');
content = content.replace(/bg-teal-500 text-slate-950/g, 'bg-emerald-800 text-white');

fs.writeFileSync(filePath, content, 'utf8');
console.log("AITransactionInput.tsx reskinned successfully!");
