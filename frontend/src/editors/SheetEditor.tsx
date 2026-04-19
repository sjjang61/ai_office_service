import * as Y from 'yjs'
import type { WebsocketProvider } from 'y-websocket'
import { useEffect, useRef, useState, useCallback } from 'react'
import HyperFormula from 'hyperformula'
import { useAwareness } from '@/hooks/useAwareness'

interface Props {
  documentId: string
  ydoc: Y.Doc
  provider: WebsocketProvider | null
  synced: boolean
}

interface CellData {
  v?: string | number | boolean
  f?: string
  s?: { bold?: boolean; bg?: string; color?: string }
}

const COLS = 26
const ROWS = 100
const COL_WIDTH = 120
const ROW_HEIGHT = 28
const HEADER_WIDTH = 50

function colName(idx: number) {
  return String.fromCharCode(65 + idx)
}

export function SheetEditor({ documentId, ydoc, provider, synced }: Props) {
  const { collaborators, updateCell } = useAwareness(provider)
  const [selectedCell, setSelectedCell] = useState<string>('A1')
  const [editingCell, setEditingCell] = useState<string | null>(null)
  const [editValue, setEditValue] = useState('')
  const [activeSheet, setActiveSheet] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)

  const hf = useRef(HyperFormula.buildEmpty({ licenseKey: 'gpl-v3' }))

  const getCellMap = useCallback(() => {
    return ydoc.getMap<CellData>(`sheet:sheet-${activeSheet}:cells`)
  }, [ydoc, activeSheet])

  const getCellValue = useCallback(
    (cellId: string): string => {
      const cells = getCellMap()
      const cell = cells.get(cellId)
      if (!cell) return ''
      if (cell.f) return cell.f
      return String(cell.v ?? '')
    },
    [getCellMap]
  )

  const getCellDisplay = useCallback(
    (cellId: string): string => {
      const cells = getCellMap()
      const cell = cells.get(cellId)
      if (!cell) return ''
      if (cell.f) {
        // 수식 계산 (간단 구현)
        try {
          return String(cell.v ?? cell.f)
        } catch {
          return '#ERR'
        }
      }
      return String(cell.v ?? '')
    },
    [getCellMap]
  )

  const setCellValue = useCallback(
    (cellId: string, value: string) => {
      const cells = getCellMap()
      if (value === '') {
        cells.delete(cellId)
      } else if (value.startsWith('=')) {
        cells.set(cellId, { v: value, f: value })
      } else {
        const num = Number(value)
        cells.set(cellId, { v: isNaN(num) ? value : num })
      }
    },
    [getCellMap]
  )

  const handleCellClick = (cellId: string) => {
    setSelectedCell(cellId)
    updateCell({ sheetId: `sheet-${activeSheet}`, range: cellId })
  }

  const handleCellDoubleClick = (cellId: string) => {
    setEditingCell(cellId)
    setEditValue(getCellValue(cellId))
    setTimeout(() => inputRef.current?.focus(), 0)
  }

  const handleEditCommit = () => {
    if (editingCell) {
      setCellValue(editingCell, editValue)
      setEditingCell(null)
      setEditValue('')
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (editingCell) {
      if (e.key === 'Enter') {
        handleEditCommit()
        // 아래 셀로 이동
        const col = selectedCell[0]
        const row = parseInt(selectedCell.slice(1))
        setSelectedCell(`${col}${row + 1}`)
      } else if (e.key === 'Escape') {
        setEditingCell(null)
        setEditValue('')
      } else if (e.key === 'Tab') {
        e.preventDefault()
        handleEditCommit()
        const colIdx = selectedCell.charCodeAt(0) - 65
        const row = selectedCell.slice(1)
        if (colIdx < COLS - 1) {
          setSelectedCell(`${colName(colIdx + 1)}${row}`)
        }
      }
      return
    }

    const col = selectedCell.charCodeAt(0) - 65
    const row = parseInt(selectedCell.slice(1))

    if (e.key === 'ArrowUp' && row > 1) setSelectedCell(`${colName(col)}${row - 1}`)
    else if (e.key === 'ArrowDown' && row < ROWS) setSelectedCell(`${colName(col)}${row + 1}`)
    else if (e.key === 'ArrowLeft' && col > 0) setSelectedCell(`${colName(col - 1)}${row}`)
    else if (e.key === 'ArrowRight' && col < COLS - 1) setSelectedCell(`${colName(col + 1)}${row}`)
    else if (e.key === 'Enter' || e.key === 'F2') {
      handleCellDoubleClick(selectedCell)
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      setCellValue(selectedCell, '')
    } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey) {
      setEditingCell(selectedCell)
      setEditValue(e.key)
      setTimeout(() => inputRef.current?.focus(), 0)
    }
  }

  // 다른 사용자 선택 셀 색상
  const collaboratorCells = new Map<string, string>()
  collaborators.forEach((state) => {
    if (state.cell?.sheetId === `sheet-${activeSheet}`) {
      collaboratorCells.set(state.cell.range, state.user.color)
    }
  })

  return (
    <div className="h-full flex flex-col bg-white" onKeyDown={handleKeyDown} tabIndex={0}>
      {/* 수식 입력 바 */}
      <div className="flex items-center border-b border-gray-200 px-2 py-1 gap-2">
        <div className="w-16 text-center text-sm font-mono text-gray-600 border border-gray-200 rounded px-2 py-0.5">
          {selectedCell}
        </div>
        <div className="w-px h-5 bg-gray-200" />
        <div className="flex-1 text-sm font-mono text-gray-800">
          {editingCell ? (
            <input
              ref={inputRef}
              value={editValue}
              onChange={(e) => setEditValue(e.target.value)}
              onBlur={handleEditCommit}
              className="w-full focus:outline-none"
            />
          ) : (
            <span>{getCellValue(selectedCell)}</span>
          )}
        </div>
      </div>

      {/* 그리드 */}
      <div className="flex-1 overflow-auto">
        <div style={{ display: 'grid' }}>
          {/* 컬럼 헤더 */}
          <div className="flex sticky top-0 bg-gray-50 border-b border-gray-200 z-10">
            <div
              style={{ width: HEADER_WIDTH, minWidth: HEADER_WIDTH }}
              className="border-r border-gray-200"
            />
            {Array.from({ length: COLS }, (_, i) => (
              <div
                key={i}
                style={{ width: COL_WIDTH, minWidth: COL_WIDTH }}
                className="text-center text-xs font-medium text-gray-500 border-r border-gray-200 py-1"
              >
                {colName(i)}
              </div>
            ))}
          </div>

          {/* 데이터 행 */}
          {Array.from({ length: ROWS }, (_, rowIdx) => {
            const row = rowIdx + 1
            return (
              <div key={row} className="flex border-b border-gray-100">
                <div
                  style={{ width: HEADER_WIDTH, minWidth: HEADER_WIDTH, height: ROW_HEIGHT }}
                  className="text-center text-xs text-gray-400 border-r border-gray-200 flex items-center justify-center bg-gray-50"
                >
                  {row}
                </div>
                {Array.from({ length: COLS }, (_, colIdx) => {
                  const cellId = `${colName(colIdx)}${row}`
                  const isSelected = cellId === selectedCell
                  const isEditing = cellId === editingCell
                  const collabColor = collaboratorCells.get(cellId)

                  return (
                    <div
                      key={cellId}
                      style={{
                        width: COL_WIDTH,
                        minWidth: COL_WIDTH,
                        height: ROW_HEIGHT,
                        outline: isSelected ? '2px solid #3b82f6' : collabColor ? `2px solid ${collabColor}` : 'none',
                        outlineOffset: '-1px',
                      }}
                      className="border-r border-gray-100 px-1 flex items-center text-sm overflow-hidden cursor-cell"
                      onClick={() => handleCellClick(cellId)}
                      onDoubleClick={() => handleCellDoubleClick(cellId)}
                    >
                      {isEditing ? (
                        <input
                          ref={inputRef}
                          value={editValue}
                          onChange={(e) => setEditValue(e.target.value)}
                          onBlur={handleEditCommit}
                          onKeyDown={handleKeyDown}
                          className="w-full h-full focus:outline-none text-sm font-mono"
                        />
                      ) : (
                        <span className="truncate">{getCellDisplay(cellId)}</span>
                      )}
                    </div>
                  )
                })}
              </div>
            )
          })}
        </div>
      </div>

      {/* 시트 탭 */}
      <div className="border-t border-gray-200 flex items-center px-2 py-1 bg-gray-50 gap-1">
        <button
          className={`px-3 py-1 text-xs rounded font-medium transition-colors ${
            activeSheet === 0
              ? 'bg-white text-gray-800 shadow-sm border border-gray-200'
              : 'text-gray-500 hover:bg-gray-100'
          }`}
          onClick={() => setActiveSheet(0)}
        >
          시트1
        </button>
        <button
          className="px-2 py-1 text-xs text-gray-400 hover:text-gray-600"
          onClick={() => {}}
        >
          +
        </button>
      </div>
    </div>
  )
}
