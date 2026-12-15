import { Construction } from 'lucide-react';

export default function ModulePlaceholder({ title, formatCode, phaseLabel, description }) {
  return (
    <div className="bg-white rounded-2xl border border-zinc-200 p-8 sm:p-12 text-center max-w-2xl mx-auto my-4 shadow-xs space-y-4">
      <div className="w-14 h-14 rounded-2xl bg-red-50 border border-red-200 text-[#D91E1E] flex items-center justify-center mx-auto">
        <Construction className="w-7 h-7" />
      </div>

      <div className="flex items-center justify-center gap-2 flex-wrap">
        {formatCode && (
          <span className="px-2.5 py-0.5 rounded-md bg-zinc-900 text-[#F8B028] text-xs font-mono font-bold">
            {formatCode}
          </span>
        )}
        <span className="px-2.5 py-0.5 rounded-full bg-red-50 text-red-700 border border-red-200 text-xs font-bold">
          {phaseLabel}
        </span>
      </div>

      <h2 className="text-xl font-extrabold text-zinc-900">{title}</h2>
      <p className="text-sm text-zinc-500 leading-relaxed">{description}</p>
    </div>
  );
}
