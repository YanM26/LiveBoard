import { memo, useEffect, useRef, type PointerEvent as ReactPointerEvent } from 'react';
import { Clock, Cog, Play, Plus, User as UserIcon } from 'lucide-react';
import type { CanvasThemePreset } from '../lib/canvasThemes';
import {
  ALL_PORTS,
  GATEWAY_VARIANT_META,
  getDefaultNodeColor,
} from '../lib/processFlow';
import type {
  CollaboratorPresence,
  ProcessFlowGatewayVariant,
  ProcessFlowNodeRecord,
  ProcessFlowPort,
} from '../types/mindmap';

interface ProcessFlowNodeCardProps {
  node: ProcessFlowNodeRecord;
  themePreset: CanvasThemePreset;
  isSelected: boolean;
  isEditing: boolean;
  isConnectMode: boolean;
  isConnectingAny: boolean;
  snappedPort: ProcessFlowPort | null;
  canEdit: boolean;
  remoteFocusUser?: CollaboratorPresence | null;
  onPointerDownNode: (e: ReactPointerEvent, node: ProcessFlowNodeRecord) => void;
  onDoubleClickNode: (node: ProcessFlowNodeRecord) => void;
  onPortPointerDown: (
    e: ReactPointerEvent,
    node: ProcessFlowNodeRecord,
    port: ProcessFlowPort
  ) => void;
  onCommitLabel: (nodeId: string, nextLabel: string) => void;
  onCancelEdit: () => void;
  onQuickAddNext: (e: ReactPointerEvent, node: ProcessFlowNodeRecord) => void;
  onStartResize?: (e: ReactPointerEvent, node: ProcessFlowNodeRecord) => void;
}

function portPositionClass(port: ProcessFlowPort): string {
  switch (port) {
    case 'top':
      return 'left-1/2 top-0 -translate-x-1/2 -translate-y-1/2';
    case 'right':
      return 'right-0 top-1/2 translate-x-1/2 -translate-y-1/2';
    case 'bottom':
      return 'left-1/2 bottom-0 -translate-x-1/2 translate-y-1/2';
    case 'left':
      return 'left-0 top-1/2 -translate-x-1/2 -translate-y-1/2';
  }
}

export const ProcessFlowNodeCard = memo(function ProcessFlowNodeCard({
  node,
  themePreset,
  isSelected,
  isEditing,
  isConnectMode,
  isConnectingAny,
  snappedPort,
  canEdit,
  remoteFocusUser,
  onPointerDownNode,
  onDoubleClickNode,
  onPortPointerDown,
  onCommitLabel,
  onCancelEdit,
  onQuickAddNext,
  onStartResize,
}: ProcessFlowNodeCardProps) {
  const inputRef = useRef<HTMLTextAreaElement | HTMLInputElement | null>(null);
  const draftRef = useRef(node.label);
  const committedRef = useRef(false);

  useEffect(() => {
    draftRef.current = node.label;
    committedRef.current = false;
    if (isEditing) {
      window.requestAnimationFrame(() => {
        inputRef.current?.focus();
        inputRef.current?.select();
      });
    }
  }, [isEditing, node.label]);

  const isDark = themePreset.mode === 'dark';
  const accent = node.color || getDefaultNodeColor(node.kind, node.variant);

  const commit = () => {
    if (committedRef.current) return;
    committedRef.current = true;
    const trimmed = draftRef.current.trim();
    onCommitLabel(node.id, trimmed || node.label);
  };

  const showPorts = isSelected || isConnectMode || isConnectingAny || snappedPort !== null;

  const renderEventShape = () => {
    const isStart = node.variant === 'start';
    const isEnd = node.variant === 'end';
    const isIntermediate = node.variant === 'intermediate';
    const fill = isDark ? 'rgba(15, 23, 42, 0.96)' : 'rgba(255, 255, 255, 0.98)';
    const tint = `${accent}${isDark ? '24' : '16'}`;

    return (
      <div className="relative flex size-full items-center justify-center">
        <svg
          width={node.width}
          height={node.height}
          viewBox="0 0 64 64"
          className="overflow-visible drop-shadow-[0_6px_16px_rgba(15,23,42,0.08)]"
          aria-hidden="true"
        >
          {/* Base opaque fill */}
          <circle cx="32" cy="32" r="28" fill={fill} />
          {/* Soft semantic tint */}
          <circle cx="32" cy="32" r="28" fill={tint} />
          {/* BPMN standard ring thickness */}
          <circle
            cx="32"
            cy="32"
            r="28"
            fill="none"
            stroke={accent}
            strokeWidth={isEnd ? 4.5 : 2.25}
          />
          {isIntermediate && (
            <circle cx="32" cy="32" r="23" fill="none" stroke={accent} strokeWidth={1.75} />
          )}
          {isSelected && (
            <circle
              cx="32"
              cy="32"
              r="32"
              fill="none"
              stroke={isDark ? '#818CF8' : '#4F46E5'}
              strokeWidth={1.75}
              strokeDasharray="4 3"
            />
          )}
        </svg>

        <span
          className="pointer-events-none absolute inset-0 flex items-center justify-center"
          style={{ color: accent }}
        >
          {isStart && <Play className="ml-0.5 size-5 fill-current" />}
          {isIntermediate && <Clock className="size-5" />}
          {isEnd && <span className="size-3.5 rounded-full" style={{ backgroundColor: accent }} />}
        </span>

        {/* Floating label below circular event */}
        <div className="absolute left-1/2 top-full mt-2 w-36 -translate-x-1/2 text-center">
          {isEditing ? (
            <input
              ref={(el) => {
                inputRef.current = el;
              }}
              type="text"
              defaultValue={node.label}
              maxLength={120}
              onPointerDown={(e) => e.stopPropagation()}
              onChange={(e) => {
                draftRef.current = e.target.value;
              }}
              onBlur={commit}
              onKeyDown={(e) => {
                e.stopPropagation();
                if (e.key === 'Enter') {
                  e.preventDefault();
                  commit();
                } else if (e.key === 'Escape') {
                  committedRef.current = true;
                  onCancelEdit();
                }
              }}
              className={`w-full rounded-lg border px-2 py-1 text-center text-xs font-semibold outline-none ${
                isDark
                  ? 'border-indigo-400 bg-slate-900 text-slate-100'
                  : 'border-indigo-500 bg-white text-slate-900 shadow-sm'
              }`}
            />
          ) : (
            <span
              className={`inline-block max-w-full truncate rounded-md px-1.5 py-0.5 text-xs font-semibold leading-snug ${
                isDark
                  ? 'bg-slate-950/75 text-slate-100'
                  : 'bg-white/85 text-slate-800'
              }`}
            >
              {node.label || 'Event'}
            </span>
          )}
        </div>
      </div>
    );
  };

  const renderGatewayShape = () => {
    const meta =
      GATEWAY_VARIANT_META[(node.variant as ProcessFlowGatewayVariant) || 'exclusive'] ??
      GATEWAY_VARIANT_META.exclusive;
    const fill = isDark ? 'rgba(15, 23, 42, 0.96)' : 'rgba(255, 255, 255, 0.98)';
    const tint = `${accent}${isDark ? '22' : '14'}`;

    return (
      <div className="relative flex size-full items-center justify-center">
        <svg
          width={node.width}
          height={node.height}
          viewBox="0 0 76 76"
          className="overflow-visible drop-shadow-[0_6px_16px_rgba(15,23,42,0.08)]"
          aria-hidden="true"
        >
          <path
            d="M 38 4 Q 40 4 42 6 L 70 34 Q 72 36 72 38 Q 72 40 70 42 L 42 70 Q 40 72 38 72 Q 36 72 34 70 L 6 42 Q 4 40 4 38 Q 4 36 6 34 L 34 6 Q 36 4 38 4 Z"
            fill={fill}
          />
          <path
            d="M 38 4 Q 40 4 42 6 L 70 34 Q 72 36 72 38 Q 72 40 70 42 L 42 70 Q 40 72 38 72 Q 36 72 34 70 L 6 42 Q 4 40 4 38 Q 4 36 6 34 L 34 6 Q 36 4 38 4 Z"
            fill={tint}
            stroke={accent}
            strokeWidth={2.25}
          />
          {isSelected && (
            <path
              d="M 38 -1 L 77 38 L 38 77 L -1 38 Z"
              fill="none"
              stroke={isDark ? '#818CF8' : '#4F46E5'}
              strokeWidth={1.6}
              strokeDasharray="4 3"
            />
          )}
        </svg>

        <span
          className="pointer-events-none absolute inset-0 flex items-center justify-center font-display text-2xl font-bold leading-none select-none"
          style={{ color: accent }}
        >
          {meta.symbol}
        </span>

        {/* Label beneath gateway */}
        <div className="absolute left-1/2 top-full mt-2 w-40 -translate-x-1/2 text-center">
          {isEditing ? (
            <input
              ref={(el) => {
                inputRef.current = el;
              }}
              type="text"
              defaultValue={node.label}
              maxLength={120}
              onPointerDown={(e) => e.stopPropagation()}
              onChange={(e) => {
                draftRef.current = e.target.value;
              }}
              onBlur={commit}
              onKeyDown={(e) => {
                e.stopPropagation();
                if (e.key === 'Enter') {
                  e.preventDefault();
                  commit();
                } else if (e.key === 'Escape') {
                  committedRef.current = true;
                  onCancelEdit();
                }
              }}
              className={`w-full rounded-lg border px-2 py-1 text-center text-xs font-semibold outline-none ${
                isDark
                  ? 'border-indigo-400 bg-slate-900 text-slate-100'
                  : 'border-indigo-500 bg-white text-slate-900 shadow-sm'
              }`}
            />
          ) : (
            <span
              className={`inline-block max-w-full truncate rounded-md px-1.5 py-0.5 text-xs font-semibold leading-snug ${
                isDark
                  ? 'bg-slate-950/75 text-slate-100'
                  : 'bg-white/85 text-slate-800'
              }`}
            >
              {node.label || 'Decision?'}
            </span>
          )}
        </div>
      </div>
    );
  };

  const renderAnnotationShape = () => {
    return (
      <div
        className={`relative flex size-full items-stretch rounded-r-xl px-3.5 py-2.5 transition-shadow ${
          isDark
            ? 'bg-slate-900/90 text-slate-200 shadow-[0_8px_22px_rgba(2,6,23,0.45)]'
            : 'bg-amber-50/75 text-slate-700 shadow-[0_8px_22px_rgba(15,23,42,0.06)]'
        } ${isSelected ? 'ring-2 ring-indigo-500/80' : ''}`}
      >
        {/* Standard BPMN Open Bracket '[' */}
        <svg
          width="14"
          height="100%"
          viewBox="0 0 14 100"
          preserveAspectRatio="none"
          className="pointer-events-none absolute bottom-0 left-0 top-0"
          aria-hidden="true"
        >
          <path
            d="M 13 2 L 2 2 L 2 98 L 13 98"
            fill="none"
            stroke={accent}
            strokeWidth="2.5"
            vectorEffect="non-scaling-stroke"
          />
        </svg>

        <div className="flex min-w-0 flex-1 flex-col justify-center pl-1.5">
          {isEditing ? (
            <textarea
              ref={(el) => {
                inputRef.current = el;
              }}
              defaultValue={node.label}
              maxLength={200}
              rows={3}
              onPointerDown={(e) => e.stopPropagation()}
              onChange={(e) => {
                draftRef.current = e.target.value;
              }}
              onBlur={commit}
              onKeyDown={(e) => {
                e.stopPropagation();
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  commit();
                } else if (e.key === 'Escape') {
                  committedRef.current = true;
                  onCancelEdit();
                }
              }}
              className={`size-full resize-none bg-transparent text-xs leading-relaxed outline-none ${
                isDark ? 'text-slate-100' : 'text-slate-800'
              }`}
            />
          ) : (
            <p className="line-clamp-3 text-xs leading-relaxed">
              {node.label || 'Double-click to add note'}
            </p>
          )}
        </div>

        {canEdit && isSelected && onStartResize && (
          <div
            onPointerDown={(e) => {
              e.stopPropagation();
              onStartResize(e, node);
            }}
            title="Drag to resize note"
            className="absolute -bottom-1.5 -right-1.5 size-3.5 cursor-nwse-resize rounded-sm border border-white bg-indigo-500 shadow-xs"
          />
        )}
      </div>
    );
  };

  const renderTaskShape = () => {
    const isUser = node.variant === 'user';
    const isService = node.variant === 'service';
    const isSubprocess = node.variant === 'subprocess';

    return (
      <div
        className={`relative flex size-full flex-col justify-center rounded-xl border px-3.5 py-2.5 transition-shadow ${
          isDark
            ? 'bg-slate-900/95 text-slate-100 shadow-[0_10px_28px_rgba(2,6,23,0.45)]'
            : 'bg-white text-slate-900 shadow-[0_8px_24px_rgba(15,23,42,0.07)]'
        } ${isSelected ? 'ring-2 ring-indigo-500 ring-offset-2 ' + themePreset.ringOffsetClass : ''}`}
        style={{
          borderColor: isSelected
            ? accent
            : isDark
            ? `${accent}55`
            : `${accent}45`,
        }}
      >
        {/* Top-left subtle BPMN activity marker */}
        {(isUser || isService) && (
          <span
            className="pointer-events-none absolute left-2.5 top-2 flex size-5 items-center justify-center rounded-md"
            style={{
              backgroundColor: `${accent}${isDark ? '24' : '14'}`,
              color: accent,
            }}
            aria-hidden="true"
          >
            {isUser ? <UserIcon className="size-3" /> : <Cog className="size-3" />}
          </span>
        )}

        <div className={`min-w-0 ${isUser || isService ? 'pl-5' : ''}`}>
          {isEditing ? (
            <input
              ref={(el) => {
                inputRef.current = el;
              }}
              type="text"
              defaultValue={node.label}
              maxLength={120}
              onPointerDown={(e) => e.stopPropagation()}
              onChange={(e) => {
                draftRef.current = e.target.value;
              }}
              onBlur={commit}
              onKeyDown={(e) => {
                e.stopPropagation();
                if (e.key === 'Enter') {
                  e.preventDefault();
                  commit();
                } else if (e.key === 'Escape') {
                  committedRef.current = true;
                  onCancelEdit();
                }
              }}
              className={`w-full rounded-md border px-1.5 py-0.5 font-display text-sm font-semibold outline-none ${
                isDark
                  ? 'border-indigo-400 bg-slate-950 text-slate-100'
                  : 'border-indigo-500 bg-slate-50 text-slate-900'
              }`}
            />
          ) : (
            <div className="truncate font-display text-[13.5px] font-semibold leading-snug">
              {node.label || 'Task'}
            </div>
          )}

          {node.description && !isEditing && (
            <p
              className={`mt-0.5 truncate text-[11px] leading-snug ${
                isDark ? 'text-slate-400' : 'text-slate-500'
              }`}
            >
              {node.description}
            </p>
          )}
        </div>

        {/* Standard BPMN Sub-process [+] marker centered on bottom border */}
        {isSubprocess && (
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute bottom-1.5 left-1/2 flex size-4 -translate-x-1/2 items-center justify-center rounded-[3px] border text-[10px] font-bold leading-none ${
              isDark ? 'bg-slate-950' : 'bg-white'
            }`}
            style={{ borderColor: accent, color: accent }}
          >
            +
          </span>
        )}

        {canEdit && isSelected && onStartResize && (
          <div
            onPointerDown={(e) => {
              e.stopPropagation();
              onStartResize(e, node);
            }}
            title="Drag to resize task"
            className="absolute -bottom-1.5 -right-1.5 size-3.5 cursor-nwse-resize rounded-sm border border-white bg-indigo-500 shadow-xs"
          />
        )}
      </div>
    );
  };

  return (
    <div
      data-flow-node={node.id}
      style={{
        left: node.x,
        top: node.y,
        width: node.width,
        height: node.height,
      }}
      onPointerDown={(e) => onPointerDownNode(e, node)}
      onDoubleClick={(e) => {
        e.stopPropagation();
        if (canEdit) onDoubleClickNode(node);
      }}
      className={`group absolute select-none ${
        isConnectMode ? 'cursor-crosshair' : canEdit ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'
      }`}
    >
      {/* Remote collaborator focus ring */}
      {remoteFocusUser && (
        <div
          className="pointer-events-none absolute -inset-2 rounded-2xl border-2"
          style={{ borderColor: remoteFocusUser.color }}
        >
          <span
            className="absolute -top-5 right-0 rounded-md px-1.5 py-0.5 text-[10px] font-semibold text-white shadow-xs whitespace-nowrap"
            style={{ backgroundColor: remoteFocusUser.color }}
          >
            {remoteFocusUser.displayName}
          </span>
        </div>
      )}

      {node.kind === 'event'
        ? renderEventShape()
        : node.kind === 'gateway'
        ? renderGatewayShape()
        : node.kind === 'annotation'
        ? renderAnnotationShape()
        : renderTaskShape()}

      {/* 4 Magnetic Connection Ports */}
      {canEdit &&
        ALL_PORTS.map((port) => {
          const isSnapped = snappedPort === port;
          return (
            <button
              key={port}
              type="button"
              aria-label={`Connect from ${port}`}
              onPointerDown={(e) => {
                e.stopPropagation();
                onPortPointerDown(e, node, port);
              }}
              className={`absolute z-20 flex size-4 cursor-crosshair items-center justify-center rounded-full transition-opacity duration-150 ${portPositionClass(
                port
              )} ${
                showPorts
                  ? 'opacity-100'
                  : 'opacity-0 group-hover:opacity-100'
              }`}
            >
              <span
                className={`block rounded-full border-2 transition-transform duration-150 ${
                  isSnapped
                    ? 'size-3.5 scale-125 border-white bg-indigo-500 ring-4 ring-indigo-500/30'
                    : isDark
                    ? 'size-2.5 border-slate-900 bg-indigo-400 hover:scale-125'
                    : 'size-2.5 border-white bg-indigo-600 shadow-xs hover:scale-125'
                }`}
              />
            </button>
          );
        })}

      {/* One-click Quick-Add Next Step handle (when selected & not End event) */}
      {canEdit && isSelected && !isEditing && !isConnectingAny && node.variant !== 'end' && (
        <button
          type="button"
          title="Add connected next step"
          aria-label="Add connected next step"
          onPointerDown={(e) => {
            e.stopPropagation();
            onQuickAddNext(e, node);
          }}
          className={`absolute -right-9 top-1/2 z-20 flex size-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border shadow-sm transition-transform hover:scale-110 ${
            isDark
              ? 'border-indigo-400/50 bg-slate-900 text-indigo-300 hover:bg-indigo-500 hover:text-white'
              : 'border-indigo-200 bg-white text-indigo-600 hover:bg-indigo-600 hover:text-white'
          }`}
        >
          <Plus className="size-3.5" />
        </button>
      )}
    </div>
  );
});
