export { parse } from 'parse5'
export function* elements(node) {
  if (node.tagName) yield node
  for (const child of node.childNodes || []) yield* elements(child)
}
export function attr(node, name) { return node.attrs?.find(a => a.name === name)?.value }
export function text(node) { return node.value ?? (node.childNodes || []).map(text).join('') }
