import { useState } from 'react';
import { Check, Copy, Download } from 'lucide-react';
import appPy from '../../../backend/app.py?raw';
import dbPy from '../../../backend/db.py?raw';
import schemaSql from '../../../backend/schema.sql?raw';
import seedSql from '../../../backend/seed.sql?raw';
import requirementsTxt from '../../../backend/requirements.txt?raw';
import envExample from '../../../backend/.env.example?raw';
import readmeMd from '../../../backend/README.md?raw';

interface BackendFile {
  name: string;
  layer: 'Backend' | 'Database' | 'Setup';
  content: string;
}

const BACKEND_FILES: BackendFile[] = [
  { name: 'app.py', layer: 'Backend', content: appPy },
  { name: 'db.py', layer: 'Backend', content: dbPy },
  { name: 'schema.sql', layer: 'Database', content: schemaSql },
  { name: 'seed.sql', layer: 'Database', content: seedSql },
  { name: 'requirements.txt', layer: 'Setup', content: requirementsTxt },
  { name: '.env.example', layer: 'Setup', content: envExample },
  { name: 'README.md', layer: 'Setup', content: readmeMd },
];

export function BackendSourceViewer() {
  const [selectedName, setSelectedName] = useState('app.py');
  const [copied, setCopied] = useState(false);

  const activeFile =
    BACKEND_FILES.find((file) => file.name === selectedName) ?? BACKEND_FILES[0];

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(activeFile.content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  function handleDownload() {
    const blob = new Blob([activeFile.content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = activeFile.name;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  return (
    <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div className="px-6 py-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-slate-900">
            Python Flask + SQLite backend files
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Inspect, copy, or download the standalone <code className="font-mono">backend/</code> source files to run locally.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleCopy}
            className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600 shrink-0" aria-hidden="true" />
                Copied
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                Copy file
              </>
            )}
          </button>
          <button
            type="button"
            onClick={handleDownload}
            className="px-3 py-1.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-xs font-medium text-white inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Download {activeFile.name}
          </button>
        </div>
      </div>

      <div className="px-4 py-2.5 border-b border-slate-100 bg-slate-50/70 flex items-center gap-1.5 overflow-x-auto">
        {BACKEND_FILES.map((file) => {
          const active = file.name === activeFile.name;
          return (
            <button
              key={file.name}
              type="button"
              onClick={() => {
                setSelectedName(file.name);
                setCopied(false);
              }}
              className={`px-3 py-1.5 rounded-md text-xs font-mono whitespace-nowrap shrink-0 transition-colors ${
                active
                  ? 'bg-white text-blue-700 font-medium shadow-sm border border-slate-200'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              {file.name}
            </button>
          );
        })}
      </div>

      <div className="px-6 py-2 bg-slate-900 border-b border-slate-800 flex items-center justify-between text-[11px] font-mono text-slate-400">
        <span>backend/{activeFile.name}</span>
        <span>{activeFile.layer}</span>
      </div>

      <pre className="p-5 bg-slate-950 text-slate-100 text-xs font-mono overflow-auto max-h-[420px] leading-relaxed">
        <code>{activeFile.content}</code>
      </pre>
    </section>
  );
}
