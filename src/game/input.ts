export interface InputHandlers {
  onInteract: () => void
}

const MOVE_KEYS = new Set([
  'w',
  'a',
  's',
  'd',
  'arrowup',
  'arrowdown',
  'arrowleft',
  'arrowright',
])

export class InputController {
  private readonly keys = new Set<string>()
  private readonly handlers: InputHandlers
  private readonly canvas: HTMLCanvasElement
  private readonly joystickBase: HTMLElement
  private readonly joystickKnob: HTMLElement
  private joystickPointer: number | null = null
  private joystickX = 0
  private joystickY = 0
  private readonly onKeyDown: (event: KeyboardEvent) => void
  private readonly onKeyUp: (event: KeyboardEvent) => void
  private readonly onCanvasPointerDown: (event: PointerEvent) => void

  constructor(
    canvas: HTMLCanvasElement,
    joystickBase: HTMLElement,
    joystickKnob: HTMLElement,
    handlers: InputHandlers,
  ) {
    this.canvas = canvas
    this.joystickBase = joystickBase
    this.joystickKnob = joystickKnob
    this.handlers = handlers

    this.onKeyDown = (event: KeyboardEvent) => {
      const target = event.target
      if (target instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) {
        return
      }
      const key = event.key.toLowerCase()
      if (MOVE_KEYS.has(key)) {
        event.preventDefault()
        this.keys.add(key)
        return
      }
      if (key === 'e' || key === ' ' || key === 'enter') {
        event.preventDefault()
        this.handlers.onInteract()
      }
    }
    this.onKeyUp = (event: KeyboardEvent) => {
      this.keys.delete(event.key.toLowerCase())
    }
    this.onCanvasPointerDown = (event: PointerEvent) => {
      if (event.pointerType === 'mouse' && event.button !== 0) {
        return
      }
      this.handlers.onInteract()
    }

    window.addEventListener('keydown', this.onKeyDown)
    window.addEventListener('keyup', this.onKeyUp)
    canvas.addEventListener('pointerdown', this.onCanvasPointerDown)
    joystickBase.addEventListener('pointerdown', this.onJoystickDown)
    joystickBase.addEventListener('pointermove', this.onJoystickMove)
    joystickBase.addEventListener('pointerup', this.onJoystickUp)
    joystickBase.addEventListener('pointercancel', this.onJoystickUp)
  }

  private readonly onJoystickDown = (event: PointerEvent): void => {
    if (this.joystickPointer !== null) {
      return
    }
    this.joystickPointer = event.pointerId
    this.joystickBase.setPointerCapture(event.pointerId)
    this.updateJoystick(event)
  }

  private readonly onJoystickMove = (event: PointerEvent): void => {
    if (event.pointerId !== this.joystickPointer) {
      return
    }
    this.updateJoystick(event)
  }

  private readonly onJoystickUp = (event: PointerEvent): void => {
    if (event.pointerId !== this.joystickPointer) {
      return
    }
    this.joystickPointer = null
    this.joystickX = 0
    this.joystickY = 0
    this.joystickKnob.style.transform = 'translate(-50%, -50%)'
  }

  private updateJoystick(event: PointerEvent): void {
    const rect = this.joystickBase.getBoundingClientRect()
    const centerX = rect.left + rect.width / 2
    const centerY = rect.top + rect.height / 2
    let dx = event.clientX - centerX
    let dy = event.clientY - centerY
    const max = rect.width * 0.34
    const length = Math.hypot(dx, dy)
    if (length > max && length > 0) {
      dx = (dx / length) * max
      dy = (dy / length) * max
    }
    const nx = dx / max
    const ny = dy / max
    this.joystickX = Math.abs(nx) < 0.16 ? 0 : nx
    this.joystickY = Math.abs(ny) < 0.16 ? 0 : ny
    this.joystickKnob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`
  }

  /** 返回归一化移动向量；键盘和摇杆可以叠加。 */
  vector(): { x: number; y: number } {
    let x = 0
    let y = 0
    if (this.keys.has('a') || this.keys.has('arrowleft')) x -= 1
    if (this.keys.has('d') || this.keys.has('arrowright')) x += 1
    if (this.keys.has('w') || this.keys.has('arrowup')) y -= 1
    if (this.keys.has('s') || this.keys.has('arrowdown')) y += 1
    x += this.joystickX
    y += this.joystickY
    const length = Math.hypot(x, y)
    if (length > 1) {
      x /= length
      y /= length
    }
    return { x, y }
  }

  destroy(): void {
    window.removeEventListener('keydown', this.onKeyDown)
    window.removeEventListener('keyup', this.onKeyUp)
    this.canvas.removeEventListener('pointerdown', this.onCanvasPointerDown)
    this.joystickBase.removeEventListener('pointerdown', this.onJoystickDown)
    this.joystickBase.removeEventListener('pointermove', this.onJoystickMove)
    this.joystickBase.removeEventListener('pointerup', this.onJoystickUp)
    this.joystickBase.removeEventListener('pointercancel', this.onJoystickUp)
  }
}
