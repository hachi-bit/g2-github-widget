// Plugin 側：ウィジェットと同じ widget.json を取得してグラスに表示するだけの最小構成。
import {
  waitForEvenAppBridge,
  TextContainerProperty,
  CreateStartUpPageContainer,
  TextContainerUpgrade,
  OsEventTypeList,
} from '@evenrealities/even_hub_sdk'

const URL = 'https://hachi-bit.github.io/g2-github-widget/widget.json'

interface WidgetData {
  header: string
  pr: string
  issue: string
  ci: string
  updated: string
  recent: string
}

const bridge = await waitForEvenAppBridge()

await bridge.createStartUpPageContainer(
  new CreateStartUpPageContainer({
    containerTotalNum: 1,
    textObject: [
      new TextContainerProperty({
        xPosition: 0,
        yPosition: 0,
        width: 576,
        height: 288,
        borderWidth: 0,
        paddingLength: 4,
        containerID: 1,
        containerName: 'main',
        content: 'Loading...',
        isEventCapture: 1,
      }),
    ],
  }),
)

function show(text: string) {
  const el = document.getElementById('app')
  if (el) el.textContent = text
  bridge.textContainerUpgrade(new TextContainerUpgrade({ containerID: 1, containerName: 'main', content: text }))
}

async function load() {
  try {
    const res = await fetch(`${URL}?t=${Date.now()}`, { cache: 'no-store' })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const d = (await res.json()) as WidgetData
    show([d.header, d.pr, d.issue, d.ci, d.updated, '', d.recent, '', 'tap:reload 2tap:exit'].join('\n'))
  } catch (e) {
    show(`GitHub widget.json error\n${e instanceof Error ? e.message : String(e)}\n\ntap:retry 2tap:exit`)
  }
}

const eventTypeOf = (env?: { eventType?: OsEventTypeList }) =>
  env ? (env.eventType ?? OsEventTypeList.CLICK_EVENT) : null

const unsubscribe = bridge.onEvenHubEvent(event => {
  const sys = eventTypeOf(event.sysEvent)
  const txt = eventTypeOf(event.textEvent)
  if (sys === OsEventTypeList.DOUBLE_CLICK_EVENT || txt === OsEventTypeList.DOUBLE_CLICK_EVENT) {
    bridge.shutDownPageContainer(1)
    return
  }
  if (sys === OsEventTypeList.CLICK_EVENT || txt === OsEventTypeList.CLICK_EVENT) {
    void load()
    return
  }
  if (sys === OsEventTypeList.SYSTEM_EXIT_EVENT || sys === OsEventTypeList.ABNORMAL_EXIT_EVENT) {
    clearInterval(timer)
    unsubscribe()
  }
})

const timer = setInterval(() => void load(), 10 * 60 * 1000)
void load()
