import type { WhiteboardItemRecord, WhiteboardShapeType } from '../types/mindmap';

export const SHAPE_OPTIONS: Array<{
  type: WhiteboardShapeType;
  label: string;
  defaultW: number;
  defaultH: number;
}> = [
  { type: 'rounded', label: 'Rounded Box', defaultW: 200, defaultH: 130 },
  { type: 'rectangle', label: 'Rectangle', defaultW: 200, defaultH: 130 },
  { type: 'circle', label: 'Circle / Oval', defaultW: 160, defaultH: 160 },
  { type: 'diamond', label: 'Diamond', defaultW: 170, defaultH: 170 },
  { type: 'triangle', label: 'Triangle', defaultW: 180, defaultH: 156 },
  { type: 'arrow-right', label: 'Arrow', defaultW: 210, defaultH: 112 },
];

export const SHAPE_FILL_SWATCHES = [
  { id: 'transparent', value: 'transparent', label: 'No fill' },
  { id: 'indigo-soft', value: '#e0e7ff', label: 'Soft Indigo' },
  { id: 'sky-soft', value: '#e0f2fe', label: 'Soft Sky' },
  { id: 'emerald-soft', value: '#dcfce7', label: 'Soft Mint' },
  { id: 'amber-soft', value: '#fef3c7', label: 'Soft Amber' },
  { id: 'rose-soft', value: '#ffe4e6', label: 'Soft Rose' },
  { id: 'violet-soft', value: '#ede9fe', label: 'Soft Violet' },
  { id: 'slate-dark', value: '#1e293b', label: 'Dark Slate' },
] as const;

export const SHAPE_STROKE_SWATCHES = [
  '#4f46e5',
  '#0284c7',
  '#059669',
  '#d97706',
  '#e11d48',
  '#7c3aed',
  '#334155',
  '#f8fafc',
] as const;

function isDarkHex(hex?: string): boolean {
  if (!hex || hex === 'transparent' || !/^#[0-9a-fA-F]{6}$/.test(hex)) return false;
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum < 0.52;
}

export function renderShapeGlyphSvg(shapeType: WhiteboardShapeType, className = 'size-5') {
  return (
    <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
      {shapeType === 'rectangle' && (
        <rect x="4" y="6" width="20" height="16" stroke="currentColor" strokeWidth="2" />
      )}
      {shapeType === 'rounded' && (
        <rect x="4" y="6" width="20" height="16" rx="4.5" stroke="currentColor" strokeWidth="2" />
      )}
      {shapeType === 'circle' && (
        <ellipse cx="14" cy="14" rx="10" ry="9" stroke="currentColor" strokeWidth="2" />
      )}
      {shapeType === 'diamond' && (
        <polygon
          points="14,3 25,14 14,25 3,14"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinejoin="round"
        />
      )}
      {shapeType === 'triangle' && (
        <polygon
          points="14,4 25,23 3,23"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinejoin="round"
        />
      )}
      {shapeType === 'arrow-right' && (
        <polygon
          points="3,10 16,10 16,5 25,14 16,23 16,18 3,18"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
}

interface WhiteboardShapeItemProps {
  item: WhiteboardItemRecord;
  isEditing: boolean;
  canEdit: boolean;
  isDarkCanvas: boolean;
  onTextChange: (nextText: string) => void;
  onStopEditing: () => void;
}

export function WhiteboardShapeItem({
  item,
  isEditing,
  canEdit,
  isDarkCanvas,
  onTextChange,
  onStopEditing,
}: WhiteboardShapeItemProps) {
  const shapeType: WhiteboardShapeType = item.shapeType || 'rounded';
  const fill = item.fillColor || '#e0e7ff';
  const stroke = item.strokeColor || '#4f46e5';
  const strokeWidth = item.strokeWidth ?? 2.5;
  const textColor =
    fill === 'transparent'
      ? isDarkCanvas
        ? '#f8fafc'
        : '#0f172a'
      : isDarkHex(fill)
      ? '#f8fafc'
      : '#0f172a';

  const pad = Math.max(3, strokeWidth);
  const w = Math.max(40, item.width);
  const h = Math.max(40, item.height);

  const labelPaddingClass =
    shapeType === 'triangle'
      ? 'pt-7 pb-3 px-6'
      : shapeType === 'diamond'
      ? 'px-8 py-6'
      : shapeType === 'arrow-right'
      ? 'pl-4 pr-10 py-3'
      : 'px-4 py-3';

  return (
    <div className="relative flex h-full w-full items-center justify-center">
      <svg
        width="100%"
        height="100%"
        viewBox={`0 0 ${w} ${h}`}
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 overflow-visible drop-shadow-[0_6px_16px_rgba(15,23,42,0.08)]"
      >
        {shapeType === 'rectangle' && (
          <rect
            x={pad}
            y={pad}
            width={Math.max(4, w - pad * 2)}
            height={Math.max(4, h - pad * 2)}
            rx={2}
            fill={fill === 'transparent' ? 'none' : fill}
            stroke={stroke}
            strokeWidth={strokeWidth}
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
        )}
        {shapeType === 'rounded' && (
          <rect
            x={pad}
            y={pad}
            width={Math.max(4, w - pad * 2)}
            height={Math.max(4, h - pad * 2)}
            rx={18}
            fill={fill === 'transparent' ? 'none' : fill}
            stroke={stroke}
            strokeWidth={strokeWidth}
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
        )}
        {shapeType === 'circle' && (
          <ellipse
            cx={w / 2}
            cy={h / 2}
            rx={Math.max(4, w / 2 - pad)}
            ry={Math.max(4, h / 2 - pad)}
            fill={fill === 'transparent' ? 'none' : fill}
            stroke={stroke}
            strokeWidth={strokeWidth}
            vectorEffect="non-scaling-stroke"
          />
        )}
        {shapeType === 'diamond' && (
          <polygon
            points={`${w / 2},${pad} ${w - pad},${h / 2} ${w / 2},${h - pad} ${pad},${h / 2}`}
            fill={fill === 'transparent' ? 'none' : fill}
            stroke={stroke}
            strokeWidth={strokeWidth}
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
        )}
        {shapeType === 'triangle' && (
          <polygon
            points={`${w / 2},${pad} ${w - pad},${h - pad} ${pad},${h - pad}`}
            fill={fill === 'transparent' ? 'none' : fill}
            stroke={stroke}
            strokeWidth={strokeWidth}
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
        )}
        {shapeType === 'arrow-right' && (
          <polygon
            points={`${pad},${h * 0.28} ${w * 0.62},${h * 0.28} ${w * 0.62},${pad} ${w - pad},${
              h / 2
            } ${w * 0.62},${h - pad} ${w * 0.62},${h * 0.72} ${pad},${h * 0.72}`}
            fill={fill === 'transparent' ? 'none' : fill}
            stroke={stroke}
            strokeWidth={strokeWidth}
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
        )}
      </svg>

      {/* Centered Shape Label */}
      <div
        className={`relative z-10 flex h-full w-full items-center justify-center ${labelPaddingClass}`}
      >
        {isEditing && canEdit ? (
          <textarea
            autoFocus
            value={item.text || ''}
            onPointerDown={(e) => e.stopPropagation()}
            onChange={(e) => onTextChange(e.target.value)}
            onBlur={onStopEditing}
            placeholder="Label…"
            style={{ color: textColor }}
            className="h-full max-h-full w-full resize-none bg-transparent text-center font-display text-sm font-semibold leading-snug focus:outline-none select-text"
          />
        ) : item.text ? (
          <div
            style={{ color: textColor }}
            className="max-h-full w-full overflow-hidden whitespace-pre-wrap break-words text-center font-display text-sm font-semibold leading-snug"
          >
            {item.text}
          </div>
        ) : null}
      </div>
    </div>
  );
}
