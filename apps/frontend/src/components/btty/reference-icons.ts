// Static UI SVGs from PostMyPost, explicitly requested by the product owner.
// Source/provenance: docs/btty/POSTMYPOST_VISUAL_MATCH.md. No user markup.
export const referenceIcons = {
  telegramView: {viewBox:'0 0 16 11',fill:'currentColor',body:'<path fill-rule="evenodd" clip-rule="evenodd" d="M8 0c5.004 0 8 4.43 8 5.5 0 1.07-2.998 5.5-8 5.5S0 6.612 0 5.5 2.997 0 8 0Zm0 1.925c-1.795 0-3.25 1.6-3.25 3.575 0 1.974 1.455 3.575 3.25 3.575s3.25-1.6 3.25-3.575c0-1.974-1.455-3.575-3.25-3.575ZM8 3.3c1.105 0 2 .985 2 2.2 0 1.215-.895 2.2-2 2.2s-2-.985-2-2.2c0-1.215.895-2.2 2-2.2Z"/>'},
  telegramViewMobile: {viewBox:'0 0 14 9',fill:'currentColor',body:'<path fill-rule="evenodd" clip-rule="evenodd" d="M6.593 0c3.524 0 5.522 3.024 6.372 4.02.076.088.28.24.277.48-.004.24-.21.418-.292.516C12.113 6.008 10.084 9 6.593 9 3.091 9 1.094 6.006.231 5.015.149 4.92.003 4.757 0 4.5c-.002-.257.14-.4.22-.49C1.103 3.01 3.068 0 6.593 0Zm.03 1.45a3.05 3.05 0 1 0 0 6.1 3.05 3.05 0 0 0 0-6.1Zm0 1.75a1.3 1.3 0 1 1 0 2.6 1.3 1.3 0 0 1 0-2.6Z"/>'},
  telegramTail: {viewBox:'0 0 6 11',fill:'currentColor',body:'<path d="M.857 11H6V0c-.165 1.838-.75 3.732-1.757 5.682C3.468 7.187 2.146 8.585.279 9.875c-.261.18-.349.463-.22.712.127.25.445.413.798.413Z"/>'},
  telegramTailMobile: {viewBox:'0 0 15 15',fill:'currentColor',body:'<path fill-rule="evenodd" clip-rule="evenodd" d="M5 0c-.002 2.69-.01 6.757-.012 6.769-.278 3.377-1.749 5.99-4.411 7.839-.135.094-.29.392.04.392 4.846 0 11.312.068 14.316-8.285L5 0Z"/>'},
  strike: {
    viewBox:'0 0 24 24', fill:'none',
    body:'<path d="M17 7c-.8-1.6-2.5-2.5-5-2.5-3 0-5 1.5-5 3.5 0 1.2.7 2.2 2 3M5 12h14M8 16c.8 2 2.3 3 4.5 3 2.8 0 4.5-1.4 4.5-3.5 0-.6-.1-1.1-.4-1.5" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"/>',
  },
  quote: {
    viewBox:'0 0 24 24', fill:'currentColor',
    body:'<path d="M5 6h5v2C7.8 8.5 7 10 7 12h3v7H3v-6c0-3.5.8-5.3 2-7Zm11 0h5v2c-2.2.5-3 2-3 4h3v7h-7v-6c0-3.5.8-5.3 2-7Z"/>',
  },
  spoiler: {
    viewBox:'0 0 24 24', fill:'currentColor',
    body:'<circle cx="5" cy="5" r="1"/><circle cx="12" cy="5" r="1"/><circle cx="19" cy="5" r="1"/><circle cx="8.5" cy="8.5" r="1"/><circle cx="15.5" cy="8.5" r="1"/><circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="8.5" cy="15.5" r="1"/><circle cx="15.5" cy="15.5" r="1"/><circle cx="5" cy="19" r="1"/><circle cx="12" cy="19" r="1"/><circle cx="19" cy="19" r="1"/>',
  },
  codeBlock: {
    viewBox:'0 0 24 24', fill:'none',
    body:'<path d="M7 3H6a2 2 0 0 0-2 2v4c0 2-1 3-2 3 1 0 2 1 2 3v4a2 2 0 0 0 2 2h1m10-18h1a2 2 0 0 1 2 2v4c0 2 1 3 2 3-1 0-2 1-2 3v4a2 2 0 0 1-2 2h-1" stroke="currentColor" stroke-linecap="round"/><circle cx="9" cy="12" r=".75" fill="currentColor"/><circle cx="12" cy="12" r=".75" fill="currentColor"/><circle cx="15" cy="12" r=".75" fill="currentColor"/>',
  },
  inlineCode: {
    viewBox:'0 0 24 24', fill:'none',
    body:'<path d="m8 6-6 6 6 6m8-12 6 6-6 6" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5"/>',
  },
  socialPost: {
    viewBox: '0 0 24 24', fill: 'none',
    body: '<path clip-rule="evenodd" d="M5.462 21h13.076A2.453 2.453 0 0 0 21 18.553V5.447A2.453 2.453 0 0 0 18.538 3H5.462A2.453 2.453 0 0 0 3 5.447v13.106A2.453 2.453 0 0 0 5.462 21Z" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"/><path stroke="currentColor" d="M3 8h18"/>',
  },
  socialStory: {
    viewBox: '0 0 24 24', fill: 'none',
    body: '<path d="M7.735 19.945a9.055 9.055 0 0 0 6.301.82M3.21 14.13a8.963 8.963 0 0 0 2.564 4.404M3.795 8.206A8.898 8.898 0 0 0 3 11.103M6.04 5.187a9.283 9.283 0 0 0-.17.2M16.605 19.728A9.05 9.05 0 0 0 21 12c0-4.963-4.047-9-9.022-9" stroke="currentColor" stroke-linecap="round"/>',
  },
  socialReels: {
    viewBox: '0 0 24 24', fill: 'none',
    body: '<path clip-rule="evenodd" d="M15.885 21h-7.77A5.116 5.116 0 0 1 3 15.885v-7.77A5.116 5.116 0 0 1 8.115 3h7.768A5.116 5.116 0 0 1 21 8.115v7.768A5.116 5.116 0 0 1 15.885 21Z" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"/><path d="m6.938 3 3.402 5.83M13.13 3l3.401 5.83M3 9h18" stroke="currentColor"/><path d="M9.873 12.485h.002-.002Zm.127 4.96v-4.887l4.238 2.437L10 17.445Z" fill="currentColor" stroke="currentColor" stroke-linejoin="round"/>',
  },
  editorClose: {
    viewBox: '0 0 24 24',
    fill: 'none',
    body: '<path d="m6 6 13 12M18 6 6 18" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"/>',
  },
  panelRightHide: {
    viewBox: '0 0 24 24',
    fill: 'none',
    body: '<path d="M11.043 3v18" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"/><path clip-rule="evenodd" d="M19 21.004H5a2 2 0 0 1-2-2v-14a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2Z" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"/><path d="M8.003 6.498h-2M8.003 9.496h-2M8.003 12.495h-2M17.5 11.5 15 9M15 14l2.5-2.5" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"/>',
  },
  panelRightShow: {
    viewBox: '0 0 24 24',
    fill: 'none',
    body: '<path d="M11.043 3v18" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"/><path clip-rule="evenodd" d="M19 21.004H5a2 2 0 0 1-2-2v-14a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2Z" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"/><path d="M8.003 6.498h-2M8.003 9.496h-2M8.003 12.495h-2M14.5 11.496l2.5-2.5M17 13.996l-2.5-2.5" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"/>',
  },
  bold: {
    viewBox: '0 0 24 24',
    fill: 'none',
    body: '<path d="M6.75 12h7a3.5 3.5 0 0 1 3.5 3.5v0a3.5 3.5 0 0 1-3.5 3.5h-7V5h5.833a3.5 3.5 0 0 1 3.5 3.5v0a3.5 3.5 0 0 1-3.5 3.5" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5"></path>',
  },
  italic: {
    viewBox: '0 0 24 24',
    fill: 'none',
    body: '<path d="M14.182 18H5.455h3.98l5.13-12h3.98-8.727" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"></path>',
  },
  underline: {
    viewBox: '0 0 24 24',
    fill: 'none',
    body: '<path d="M6 20h12M17 5v6a5 5 0 0 1-10 0V5" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"></path>',
  },
  bullet: {
    viewBox: '0 0 24 24',
    fill: 'none',
    body: '<path d="M11 19h10M11 12h10M11 5h10M5 4a1 1 0 1 0 0 2 1 1 0 0 0 0-2M5 11a1 1 0 1 0 0 2 1 1 0 0 0 0-2M5 18a1 1 0 1 0 0 2 1 1 0 0 0 0-2" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"></path>',
  },
  ordered: {
    viewBox: '0 0 24 24',
    fill: 'none',
    body: '<path d="M11 19h10M11 12h10M11 5h10M5 7V3L4 4M4 10h2v1.6l-2 1.2V14h2.2M4 17h2v2m0 0H4m2 0v2H4" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"></path>',
  },
  undo: {
    viewBox: '0 0 24 24',
    fill: 'none',
    body: '<path d="M4.957 9H15.62c2.395 0 4.337 1.79 4.337 4 0 2.209-1.942 4-4.337 4h-5.138" stroke="currentColor" stroke-linecap="round"></path><path d="M6.957 12 3.999 9l2.957-3" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"></path>',
  },
  redo: {
    viewBox: '0 0 24 24',
    fill: 'none',
    body: '<path d="M19 9H8.337C5.942 9 4 10.79 4 13c0 2.209 1.942 4 4.337 4h5.138" stroke="currentColor" stroke-linecap="round"></path><path d="m17 12 2.958-3-2.957-3" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"></path>',
  },
  link: {
    viewBox: '0 0 24 24',
    fill: 'none',
    body: '<path d="M15.964 6.036a3.535 3.535 0 0 1 5 0v0a3.535 3.535 0 0 1 0 5l-5.879 5.879a3.535 3.535 0 0 1-5 0v0a3.535 3.535 0 0 1 0-5l.879-.879" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"></path><path d="M8.036 18.964a3.535 3.535 0 0 1-5 0v0a3.535 3.535 0 0 1 0-5l5.879-5.879a3.535 3.535 0 0 1 5 0v0a3.535 3.535 0 0 1 0 5L13 14" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"></path>',
  },
  focus: {
    viewBox: '0 0 24 24',
    fill: 'none',
    body: '<path d="M15 5h4v4M14 10l5-5M9 19H5v-4M10 14l-5 5" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"></path>',
  },
  arrow: {
    viewBox: '0 0 24 24',
    fill: 'none',
    body: '<path d="m14 8-4 4 4 4" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"></path>',
  },
  eye: {
    viewBox: '0 0 24 24',
    fill: 'none',
    body: '<path clip-rule="evenodd" d="M3.118 12.467a.987.987 0 0 1 0-.935C5.01 8.033 8.505 5 12 5s6.99 3.033 8.882 6.533a.987.987 0 0 1 0 .935C18.99 15.967 15.495 19 12 19s-6.99-3.033-8.882-6.533Z" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"></path><path d="M14.121 9.879A3 3 0 1 1 9.88 14.12 3 3 0 0 1 14.12 9.88" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"></path>',
  },
  plus: {
    viewBox: '0 0 24 24',
    fill: 'none',
    body: '<path d="M12 5v14M5 12h14" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"></path>',
  },
  edit: {
    viewBox: '0 0 24 24',
    fill: 'none',
    body: '<path d="M12 12 7.5 2.996 2.996 12M3.897 10.198h7.201" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"></path><path clip-rule="evenodd" d="m14.623 20.681 6.058-6.057c.43-.43.43-1.127 0-1.556l-1.746-1.745a1.099 1.099 0 0 0-1.555 0l-6.058 6.057a1.098 1.098 0 0 0-.322.777v2.847h2.846c.291 0 .57-.115.777-.323Z" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"></path>',
  },
  history: {
    viewBox: '0 0 24 24',
    fill: 'none',
    body: '<path d="m6.375 12-2.25 2.25L1.875 12" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"></path><path d="M4.125 12c0 .694.086 1.366.235 2.015M22.125 12a9 9 0 0 0-9-9 9 9 0 0 0-9 9M13.125 21a9 9 0 0 0 9-9M5.754 17.155A8.982 8.982 0 0 0 13.125 21" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"></path><path d="m16.496 14.871-3.652-2.173V7.985" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"></path>',
  },
  info: {
    viewBox: '0 0 24 24',
    fill: 'none',
    body: '<path d="M7.78 7.674a4.012 4.012 0 0 1 4.074-3.101 3.93 3.93 0 0 1 4.14 3.68c0 2.767-3.957 3.68-3.957 5.52M12.268 18.833a.23.23 0 1 1-.23-.23M12.039 18.602a.23.23 0 0 1 .23.23" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"></path>',
  },
  search: {
    viewBox: '0 0 24 24',
    fill: 'none',
    body: '<circle cx="11.059" cy="11.059" r="7.062" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"></circle><path d="m20.003 20.003-3.951-3.951" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"></path>',
  },
  doc: {
    viewBox: '0 0 24 24',
    fill: 'none',
    body: '<path clip-rule="evenodd" d="m18.414 6.414-2.828-2.828A2 2 0 0 0 14.172 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7.828a2 2 0 0 0-.586-1.414v0Z" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"></path><path d="M19 8h-4a1 1 0 0 1-1-1V3" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"></path>',
  },
  video: {
    viewBox: '0 0 24 24',
    fill: 'none',
    body: '<path clip-rule="evenodd" d="M13.125 17.75H5.25A2.25 2.25 0 0 1 3 15.5v-7a2.25 2.25 0 0 1 2.25-2.25h7.875a2.25 2.25 0 0 1 2.25 2.25v7a2.25 2.25 0 0 1-2.25 2.25Z" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"></path><path d="m15.375 13.097 3.795 3.054c.736.593 1.83.069 1.83-.876v-6.55c0-.945-1.094-1.469-1.83-.876l-3.795 3.054" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"></path>',
  },
  home: {
    viewBox: '0 0 24 24',
    fill: 'none',
    body: '<path d="M7 17h10" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"></path><path clip-rule="evenodd" d="m10.714 2.468-7 5.874A2 2 0 0 0 3 9.874V19a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V9.874a2 2 0 0 0-.714-1.532l-7-5.874a2 2 0 0 0-2.572 0Z" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"></path>',
  },
  cases: {
    viewBox: '0 0 24 24',
    fill: 'none',
    body: '<path clip-rule="evenodd" d="M19 6.94h-6.471a1 1 0 0 1-.827-.438l-1.405-2.065A1 1 0 0 0 9.471 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V8.94a2 2 0 0 0-2-2Z" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"></path>',
  },
  review: {
    viewBox: '0 0 24 24',
    fill: 'none',
    body: '<path d="M11 5h10M11 12h10M11 19h10" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"></path><path clip-rule="evenodd" d="M6 7H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v2a1 1 0 0 1-1 1ZM6 14H4a1 1 0 0 1-1-1v-2a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v2a1 1 0 0 1-1 1ZM6 21H4a1 1 0 0 1-1-1v-2a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v2a1 1 0 0 1-1 1Z" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"></path>',
  },
  calendar: {
    viewBox: '0 0 24 24',
    fill: 'none',
    body: '<path d="M7.498 2.996v3.001M16.502 2.996v3.001M2.996 9.5h18.008" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"></path><rect x="2.996" y="4.497" width="18.008" height="16.507" rx="3" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"></rect>',
  },
  media: {
    viewBox: '0 0 24 24',
    fill: 'none',
    body: '<path clip-rule="evenodd" d="M2.996 6.998a4.002 4.002 0 0 1 4.002-4.002h10.004a4.002 4.002 0 0 1 4.002 4.002v10.004a4.002 4.002 0 0 1-4.002 4.002H6.998a4.002 4.002 0 0 1-4.002-4.002V6.998Z" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"></path><path d="m12 16.002 4.588-4.588a2 2 0 0 1 2.83 0L21.003 13" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"></path><circle cx="7.498" cy="7.498" r="1.501" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"></circle><path d="m3.35 18.647 4.231-4.232a2 2 0 0 1 2.83 0l6.419 6.42" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"></path>',
  },
  channels: {
    viewBox: '0 0 24 24',
    fill: 'none',
    body: '<path clip-rule="evenodd" d="M7.503 9.004H4.502a1.5 1.5 0 0 1-1.5-1.5V4.501a1.5 1.5 0 0 1 1.5-1.5h3.001a1.5 1.5 0 0 1 1.5 1.5v3.001a1.5 1.5 0 0 1-1.5 1.5ZM19.508 17.008h-3.001a1.5 1.5 0 0 1-1.5-1.501v-3.001a1.5 1.5 0 0 1 1.5-1.501h3.001a1.5 1.5 0 0 1 1.5 1.5v3.002a1.5 1.5 0 0 1-1.5 1.5ZM19.508 8.008h-5.001a1.5 1.5 0 0 1-1.5-1.501V4.506a1.5 1.5 0 0 1 1.5-1.501h5.001a1.5 1.5 0 0 1 1.5 1.5v2.002a1.5 1.5 0 0 1-1.5 1.5ZM9.75 21h-4.5A2.25 2.25 0 0 1 3 18.75v-4.5A2.25 2.25 0 0 1 5.25 12h4.5A2.25 2.25 0 0 1 12 14.25v4.5A2.25 2.25 0 0 1 9.75 21Z" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"></path>',
  },
  settings: {
    viewBox: '0 0 24 24',
    fill: 'none',
    body: '<path d="M14.121 9.879A3 3 0 1 1 9.88 14.12 3 3 0 0 1 14.12 9.88" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"></path><path clip-rule="evenodd" d="M16.18 18.725v0a1.29 1.29 0 0 0 1.823 0l.722-.722a1.29 1.29 0 0 0 0-1.823v0a1.324 1.324 0 0 1-.284-1.453 7.63 7.63 0 0 0 .065-.16 1.217 1.217 0 0 1 1.137-.766h.067c.712 0 1.289-.577 1.289-1.289v-1.021c0-.712-.577-1.289-1.289-1.289h-.067c-.5 0-.954-.301-1.137-.766a7.63 7.63 0 0 0-.065-.16 1.324 1.324 0 0 1 .284-1.453v0a1.29 1.29 0 0 0 0-1.823l-.722-.722a1.29 1.29 0 0 0-1.823 0v0a1.324 1.324 0 0 1-1.453.284l-.16-.065a1.227 1.227 0 0 1-.767-1.141v-.067C13.8 3.577 13.223 3 12.511 3H11.49a1.29 1.29 0 0 0-1.29 1.289v.067c0 .5-.301.954-.766 1.137-.054.022-.107.043-.16.066a1.324 1.324 0 0 1-1.453-.284v0a1.29 1.29 0 0 0-1.823 0l-.723.722a1.29 1.29 0 0 0 0 1.823v0c.382.382.494.955.284 1.453a5.419 5.419 0 0 0-.065.161 1.22 1.22 0 0 1-1.138.766h-.067C3.577 10.2 3 10.777 3 11.489v1.021c0 .713.577 1.29 1.289 1.29h.067c.5 0 .954.301 1.137.766l.065.16c.21.498.098 1.071-.284 1.453v0a1.29 1.29 0 0 0 0 1.823l.722.722a1.29 1.29 0 0 0 1.823 0v0a1.324 1.324 0 0 1 1.453-.284l.16.065c.466.183.766.637.766 1.137v.067c0 .712.577 1.289 1.289 1.289h1.021c.712 0 1.289-.577 1.289-1.289v-.067c0-.5.301-.954.766-1.137l.16-.065a1.332 1.332 0 0 1 1.457.285v0Z" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"></path>',
  },
  menu: {
    viewBox: '0 0 24 24',
    fill: 'none',
    body: '<path d="M5.498 12h13.005M5.498 17.002h13.005M5.497 6.998h13.005" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"></path>',
  },
  close: {
    viewBox: '0 0 24 24',
    fill: 'none',
    body: '<path d="m8 8 8 8M16 8l-8 8" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"></path>',
  },
  more: {
    viewBox: '0 0 24 24',
    fill: 'none',
    body: '<path d="M6.498 11.997c0-.275-.225-.5-.5-.497-.276 0-.5.225-.5.5s.224.5.5.5c.275 0 .5-.225.5-.503M12.5 11.997c0-.275-.225-.5-.5-.497-.275 0-.5.225-.5.5s.225.5.5.5.5-.225.5-.503M18.503 11.997c0-.275-.225-.5-.5-.497-.276 0-.5.225-.5.5s.224.5.5.5c.275 0 .5-.225.5-.503" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"></path>',
  },
  chevron: {
    viewBox: '0 0 24 24',
    fill: 'none',
    body: '<path d="m10 16 4-4-4-4" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"></path>',
  },
  down: {
    viewBox: '0 0 24 24',
    fill: 'none',
    body: '<path d="m8 10 4 4 4-4" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"></path>',
  },
  sun: {
    viewBox: '0 0 24 24',
    fill: 'none',
    body: '<path d="M12 18.25v2.5M12 3.25v2.5" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"></path><path clip-rule="evenodd" d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"></path><path d="m7.58 16.42-1.77 1.77M18.19 5.81l-1.77 1.77M5.75 12h-2.5M20.75 12h-2.5M7.58 7.58 5.81 5.81M18.19 18.19l-1.77-1.77" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"></path>',
  },
  moon: {
    viewBox: '0 0 24 24',
    fill: 'none',
    body: '<path d="M14 6V4M13 5h2M19 7v4M21 9h-4" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"></path><path clip-rule="evenodd" d="M17.4 16c-2.5.8-5.4.3-7.4-1.7-2.5-2.5-2.7-6.5-.7-9.3C5.2 5.4 2 8.8 2 13c0 4.4 3.6 8 8 8 3.3 0 6.2-2.1 7.4-5Z" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"></path>',
  },
  bell: {
    viewBox: '0 0 24 24',
    fill: 'none',
    body: '<path d="M13.6 20h-3.2" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"></path><path clip-rule="evenodd" d="M17 10.032V10v0a5 5 0 0 0-5-5v0a5 5 0 0 0-5 5v2.504a.855.855 0 0 1-.472.764l-.503.251A1.857 1.857 0 0 0 5 15.178v0c0 1.024.83 1.854 1.854 1.854h10.292c1.024 0 1.854-.83 1.854-1.854v0c0-.702-.397-1.344-1.025-1.658l-.503-.251a.857.857 0 0 1-.472-.765v-2.472Z" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"></path>',
  },
  external: {
    viewBox: '0 0 24 24',
    fill: 'none',
    body: '<path d="M13 19H7a2 2 0 0 1-2-2V5M11 5h6a2 2 0 0 1 2 2v12" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"></path><path d="M7.5 7.5 5 5 2.5 7.5M16 16l3 3 3-3" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"></path>',
  },
  leaf: {
    viewBox: '0 0 24 24',
    fill: 'none',
    body: '<g stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M20 3C7 2 2 8 5 15c3 7 15 3 15-12Z"/><path d="m4 21 11-11"/></g>',
  },
} as const;
