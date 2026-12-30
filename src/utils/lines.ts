/**
 * Breaks a text into the lines it has on screen and wraps each in two spans: the outer one is the slot, the inner one can move in it.
 * Returns the slots and a function that puts the plain text back.
 */
export function splitLines(element: HTMLElement) {
  const text = element.textContent ?? ''
  element.replaceChildren(...text.split(' ').flatMap((word, i) => [...(i ? [' '] : []), Object.assign(document.createElement('span'), { textContent: word })]))
  const lines: string[][] = []
  let top = NaN
  for (const word of element.children as HTMLCollectionOf<HTMLElement>) {
    if (Math.abs(word.offsetTop - top) > 2 || Number.isNaN(top)) lines.push([])
    top = word.offsetTop
    lines.at(-1)!.push(word.textContent!)
  }
  const slots = lines.map((words) => {
    const slot = document.createElement('span')
    slot.className = 'slot'
    slot.append(Object.assign(document.createElement('span'), { textContent: words.join(' ') }))
    return slot
  })
  // The spaces between the lines keep it one sentence for screen readers and for copying
  element.replaceChildren(...slots.flatMap((slot, i) => [...(i ? [' '] : []), slot]))
  return { slots, restore: () => element.replaceChildren(text) }
}

/** For revealing a text whole lines at a time: an ease with as many steps as it has lines */
export const lineSteps = (element: HTMLElement) => `steps(${Math.max(1, Math.round(element.offsetHeight / parseFloat(getComputedStyle(element).lineHeight)))})`
