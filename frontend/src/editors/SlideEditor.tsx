import * as Y from 'yjs'
import type { WebsocketProvider } from 'y-websocket'
import { useEffect, useRef, useState, useCallback } from 'react'
import { useAwareness } from '@/hooks/useAwareness'
import {
  Plus, Trash2, Copy, ChevronUp, ChevronDown,
  Type, Square, Image, LayoutTemplate,
} from 'lucide-react'

interface SlideObject {
  id: string
  type: 'text' | 'shape' | 'image'
  x: number
  y: number
  w: number
  h: number
  rotate: number
  props: {
    text?: string
    fill?: string
    fontSize?: number
    src?: string
  }
}

interface Slide {
  id: string
  bg: string
  objects: SlideObject[]
}

interface Props {
  documentId: string
  ydoc: Y.Doc
  provider: WebsocketProvider | null
  synced: boolean
}

function generateId() {
  return Math.random().toString(36).slice(2, 9)
}

const SLIDE_W = 960
const SLIDE_H = 540

export function SlideEditor({ documentId, ydoc, provider, synced }: Props) {
  const { collaborators, updateSlide } = useAwareness(provider)
  const [currentSlideIdx, setCurrentSlideIdx] = useState(0)
  const [selectedObjectId, setSelectedObjectId] = useState<string | null>(null)
  const [slides, setSlides] = useState<Slide[]>([])
  const [isDragging, setIsDragging] = useState(false)
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 })
  const canvasRef = useRef<HTMLDivElement>(null)

  const ySlides = ydoc.getArray<Y.Map<unknown>>('slides')

  // Yjs 슬라이드 데이터 동기화
  useEffect(() => {
    const loadSlides = () => {
      if (ySlides.length === 0) {
        // 초기 슬라이드 추가
        const slide = new Y.Map()
        slide.set('id', generateId())
        slide.set('bg', '#ffffff')
        slide.set('objects', [
          {
            id: generateId(),
            type: 'text',
            x: 100,
            y: 150,
            w: 760,
            h: 100,
            rotate: 0,
            props: { text: '제목을 입력하세요', fontSize: 40 },
          },
        ])
        ydoc.transact(() => {
          ySlides.push([slide])
        })
      }

      const parsed: Slide[] = ySlides.toArray().map((s) => ({
        id: s.get('id') as string,
        bg: (s.get('bg') as string) ?? '#ffffff',
        objects: (s.get('objects') as SlideObject[]) ?? [],
      }))
      setSlides(parsed)
    }

    loadSlides()
    ySlides.observe(loadSlides)
    return () => ySlides.unobserve(loadSlides)
  }, [ydoc, ySlides])

  const currentSlide = slides[currentSlideIdx]

  const updateSlideData = useCallback(
    (updater: (slide: Slide) => Slide) => {
      if (!currentSlide) return
      const newSlides = slides.map((s, i) =>
        i === currentSlideIdx ? updater(s) : s
      )
      setSlides(newSlides)
      ydoc.transact(() => {
        const ySlide = ySlides.get(currentSlideIdx)
        if (ySlide) {
          const updated = newSlides[currentSlideIdx]
          ySlide.set('objects', updated.objects)
          ySlide.set('bg', updated.bg)
        }
      })
    },
    [currentSlide, currentSlideIdx, slides, ydoc, ySlides]
  )

  const addSlide = () => {
    const slide = new Y.Map()
    slide.set('id', generateId())
    slide.set('bg', '#ffffff')
    slide.set('objects', [])
    ydoc.transact(() => {
      ySlides.push([slide])
    })
    setCurrentSlideIdx(slides.length)
  }

  const deleteSlide = () => {
    if (slides.length <= 1) return
    ydoc.transact(() => {
      ySlides.delete(currentSlideIdx, 1)
    })
    setCurrentSlideIdx(Math.max(0, currentSlideIdx - 1))
  }

  const addObject = (type: 'text' | 'shape') => {
    const obj: SlideObject = {
      id: generateId(),
      type,
      x: 100,
      y: 100,
      w: type === 'text' ? 400 : 200,
      h: type === 'text' ? 60 : 150,
      rotate: 0,
      props: type === 'text' ? { text: '텍스트', fontSize: 20 } : { fill: '#4f80e1' },
    }
    updateSlideData((s) => ({ ...s, objects: [...s.objects, obj] }))
    setSelectedObjectId(obj.id)
  }

  const deleteObject = () => {
    if (!selectedObjectId) return
    updateSlideData((s) => ({
      ...s,
      objects: s.objects.filter((o) => o.id !== selectedObjectId),
    }))
    setSelectedObjectId(null)
  }

  const handleObjectMouseDown = (e: React.MouseEvent, objId: string) => {
    e.stopPropagation()
    setSelectedObjectId(objId)
    setIsDragging(true)
    setDragStart({ x: e.clientX, y: e.clientY })
  }

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging || !selectedObjectId) return
    const dx = e.clientX - dragStart.x
    const dy = e.clientY - dragStart.y
    updateSlideData((s) => ({
      ...s,
      objects: s.objects.map((o) =>
        o.id === selectedObjectId ? { ...o, x: o.x + dx, y: o.y + dy } : o
      ),
    }))
    setDragStart({ x: e.clientX, y: e.clientY })
  }

  const handleMouseUp = () => setIsDragging(false)

  const scale = 0.7

  return (
    <div className="h-full flex bg-gray-800">
      {/* 슬라이드 목록 패널 */}
      <div className="w-48 bg-gray-900 flex flex-col">
        <div className="p-2 flex items-center justify-between border-b border-gray-700">
          <span className="text-xs text-gray-400 font-medium">슬라이드</span>
          <button
            onClick={addSlide}
            className="text-gray-400 hover:text-white"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-2 space-y-2">
          {slides.map((slide, idx) => (
            <div
              key={slide.id}
              onClick={() => {
                setCurrentSlideIdx(idx)
                updateSlide({ slideId: slide.id, objectId: selectedObjectId })
              }}
              className={`rounded border-2 cursor-pointer transition-colors ${
                idx === currentSlideIdx
                  ? 'border-blue-500'
                  : 'border-transparent hover:border-gray-600'
              }`}
              style={{ background: slide.bg, aspectRatio: '16/9', position: 'relative' }}
            >
              <div className="absolute top-0.5 left-1 text-[8px] text-gray-500">{idx + 1}</div>
              {slide.objects.map((obj) => (
                <div
                  key={obj.id}
                  style={{
                    position: 'absolute',
                    left: (obj.x / SLIDE_W) * 100 + '%',
                    top: (obj.y / SLIDE_H) * 100 + '%',
                    width: (obj.w / SLIDE_W) * 100 + '%',
                    fontSize: 6,
                    overflow: 'hidden',
                    whiteSpace: 'nowrap',
                    color: '#333',
                  }}
                >
                  {obj.type === 'text' && obj.props.text}
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* 메인 캔버스 */}
      <div className="flex-1 flex flex-col">
        {/* 툴바 */}
        <div className="bg-gray-700 border-b border-gray-600 px-3 py-1.5 flex items-center gap-2">
          <button
            onClick={() => addObject('text')}
            className="flex items-center gap-1 px-2 py-1 text-xs text-gray-300 hover:text-white hover:bg-gray-600 rounded"
          >
            <Type className="w-3.5 h-3.5" /> 텍스트
          </button>
          <button
            onClick={() => addObject('shape')}
            className="flex items-center gap-1 px-2 py-1 text-xs text-gray-300 hover:text-white hover:bg-gray-600 rounded"
          >
            <Square className="w-3.5 h-3.5" /> 도형
          </button>
          {selectedObjectId && (
            <>
              <div className="w-px h-4 bg-gray-600" />
              <button
                onClick={deleteObject}
                className="flex items-center gap-1 px-2 py-1 text-xs text-red-400 hover:text-red-300 hover:bg-gray-600 rounded"
              >
                <Trash2 className="w-3.5 h-3.5" /> 삭제
              </button>
            </>
          )}
          <div className="ml-auto flex items-center gap-1">
            <button
              onClick={deleteSlide}
              disabled={slides.length <= 1}
              className="text-xs text-gray-400 hover:text-red-400 disabled:opacity-30 px-2 py-1 rounded"
            >
              슬라이드 삭제
            </button>
          </div>
        </div>

        {/* 캔버스 영역 */}
        <div className="flex-1 overflow-auto flex items-center justify-center bg-gray-800 p-8">
          {currentSlide && (
            <div
              ref={canvasRef}
              style={{
                width: SLIDE_W * scale,
                height: SLIDE_H * scale,
                background: currentSlide.bg,
                position: 'relative',
                boxShadow: '0 4px 24px rgba(0,0,0,0.4)',
                transform: `scale(1)`,
                overflow: 'hidden',
              }}
              onClick={() => setSelectedObjectId(null)}
              onMouseMove={handleMouseMove}
              onMouseUp={handleMouseUp}
            >
              {currentSlide.objects.map((obj) => {
                const isSelected = obj.id === selectedObjectId

                // 다른 사용자 선택 표시
                const collaboratorColor = [...collaborators.values()].find(
                  (s) => s.slide?.slideId === currentSlide.id && s.slide?.objectId === obj.id
                )?.user.color

                return (
                  <div
                    key={obj.id}
                    style={{
                      position: 'absolute',
                      left: obj.x * scale,
                      top: obj.y * scale,
                      width: obj.w * scale,
                      height: obj.h * scale,
                      transform: `rotate(${obj.rotate}deg)`,
                      outline: isSelected
                        ? '2px solid #3b82f6'
                        : collaboratorColor
                        ? `2px solid ${collaboratorColor}`
                        : 'none',
                      cursor: isDragging ? 'grabbing' : 'grab',
                      userSelect: 'none',
                    }}
                    onMouseDown={(e) => handleObjectMouseDown(e, obj.id)}
                  >
                    {obj.type === 'text' && (
                      <div
                        style={{
                          fontSize: (obj.props.fontSize ?? 20) * scale,
                          color: obj.props.fill ?? '#000',
                          width: '100%',
                          height: '100%',
                          display: 'flex',
                          alignItems: 'center',
                        }}
                        contentEditable={isSelected}
                        suppressContentEditableWarning
                        onBlur={(e) => {
                          updateSlideData((s) => ({
                            ...s,
                            objects: s.objects.map((o) =>
                              o.id === obj.id
                                ? { ...o, props: { ...o.props, text: e.target.textContent ?? '' } }
                                : o
                            ),
                          }))
                        }}
                      >
                        {obj.props.text}
                      </div>
                    )}
                    {obj.type === 'shape' && (
                      <div
                        style={{
                          width: '100%',
                          height: '100%',
                          background: obj.props.fill ?? '#4f80e1',
                          borderRadius: 4,
                        }}
                      />
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>

      {/* 속성 패널 */}
      <div className="w-56 bg-gray-900 border-l border-gray-700 p-3">
        <p className="text-xs font-medium text-gray-400 mb-3">속성</p>
        {currentSlide && (
          <div className="space-y-3">
            <div>
              <label className="text-xs text-gray-500">배경색</label>
              <input
                type="color"
                value={currentSlide.bg}
                onChange={(e) =>
                  updateSlideData((s) => ({ ...s, bg: e.target.value }))
                }
                className="w-full h-8 mt-1 rounded cursor-pointer"
              />
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
