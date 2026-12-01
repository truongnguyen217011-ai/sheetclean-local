import { FileSpreadsheet, Lock, UploadCloud } from 'lucide-react';
import { useRef, useState } from 'react';

interface FileDropzoneProps {
  title: string;
  subtitle: string;
  browseLabel: string;
  multiple?: boolean;
  locked?: boolean;
  lockedLabel?: string;
  compact?: boolean;
  accept?: string;
  onFilesSelected: (files: File[]) => void;
  onLockedClick?: () => void;
}

export function FileDropzone({
  title,
  subtitle,
  browseLabel,
  multiple = false,
  locked = false,
  lockedLabel,
  compact = false,
  accept = '.csv,.tsv,.txt,.xlsx,.xls',
  onFilesSelected,
  onLockedClick,
}: FileDropzoneProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);

  const handleFiles = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    if (locked) {
      onLockedClick?.();
      return;
    }
    onFilesSelected(Array.from(fileList));
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        if (!locked) setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        handleFiles(e.dataTransfer.files);
      }}
      onClick={() => {
        if (locked) {
          onLockedClick?.();
        } else {
          inputRef.current?.click();
        }
      }}
      className={`group relative cursor-pointer rounded-xl border-2 border-dashed transition ${
        compact ? 'p-5' : 'p-8'
      } ${
        locked
          ? 'border-slate-200 bg-slate-50/80 hover:border-indigo-300 hover:bg-indigo-50/30'
          : dragging
            ? 'border-emerald-500 bg-emerald-50/70'
            : 'border-slate-300 bg-white hover:border-indigo-400 hover:bg-slate-50/70'
      }`}
    >
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple={multiple}
        className="hidden"
        onChange={(e) => {
          handleFiles(e.target.files);
          e.target.value = '';
        }}
      />

      <div className="flex flex-col items-center text-center">
        <div
          className={`mb-3 flex h-11 w-11 items-center justify-center rounded-xl transition ${
            locked
              ? 'bg-slate-200 text-slate-500 group-hover:bg-indigo-100 group-hover:text-indigo-600'
              : dragging
                ? 'bg-emerald-100 text-emerald-600'
                : 'bg-indigo-50 text-indigo-600 group-hover:bg-indigo-100'
          }`}
        >
          {locked ? (
            <Lock className="h-5 w-5" />
          ) : compact ? (
            <FileSpreadsheet className="h-5 w-5" />
          ) : (
            <UploadCloud className="h-6 w-6" />
          )}
        </div>
        <p className="text-sm font-semibold text-slate-900">{title}</p>
        <p className="mt-1 max-w-md text-xs text-slate-500">{subtitle}</p>
        <span
          className={`mt-3 inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold shadow-sm transition ${
            locked
              ? 'bg-indigo-600 text-white hover:bg-indigo-700'
              : 'bg-slate-900 text-white group-hover:bg-indigo-600'
          }`}
        >
          {locked ? lockedLabel || browseLabel : browseLabel}
        </span>
      </div>
    </div>
  );
}
