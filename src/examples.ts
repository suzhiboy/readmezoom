import type { Language } from './i18n.ts'
import { sample } from './scene.ts'
import type { Focus, Theme } from './scene.ts'

type ExampleShot = {
  asset: string; name: string; points: Focus[]; captions: Record<Language, string[]>;
}
type Example = {
  shots: readonly ExampleShot[]; theme: Theme; text: Record<Language, { title: string; hint: string }>;
}
const dashboard: ExampleShot = {
  asset: 'example.svg', name: 'almanac-example.png', points: sample.points,
  captions: {
    en: ['Track your work', 'Plan what’s next', 'Jump to a project'],
    zh: ['跟踪工作进度', '规划下一步', '跳转到项目'],
  },
}

export const examples = {
  almanac: {
    shots: [dashboard], theme: sample.theme,
    text: {
      en: { title: 'Project dashboard', hint: 'Show what people can do in a web app.' },
      zh: { title: '项目看板', hint: '带读者看网页应用里的常用功能。' },
    },
  },
  terminal: {
    theme: 'dark',
    shots: [{
      asset: 'example-terminal.svg', name: 'trail-terminal.png',
      points: [
        { x: 0.29, y: 0.25, zoom: 1.8, hold: 1.25, label: '' },
        { x: 0.37, y: 0.51, zoom: 1.8, hold: 1.25, label: '' },
        { x: 0.3, y: 0.81, zoom: 1.9, hold: 1.25, label: '' },
      ],
      captions: {
        en: ['Run the check', 'Scan the results', 'Find the report'],
        zh: ['运行检查', '查看扫描结果', '找到报告'],
      },
    }],
    text: {
      en: { title: 'Terminal command', hint: 'Walk through a command and its output.' },
      zh: { title: '终端命令', hint: '依次展示使用命令和输出结果。' },
    },
  },
  mobile: {
    theme: 'gradient',
    shots: [{
      asset: 'example-mobile.svg', name: 'fieldnotes-mobile.png',
      points: [
        { x: 0.49, y: 0.31, zoom: 1.5, hold: 1.25, label: '' },
        { x: 0.48, y: 0.59, zoom: 1.5, hold: 1.25, label: '' },
        { x: 0.83, y: 0.9, zoom: 1.7, hold: 1.25, label: '' },
      ],
      captions: {
        en: ['Open today’s walk', 'Review recent notes', 'Add an entry'],
        zh: ['查看今天的路线', '回顾最近的笔记', '添加一条记录'],
      },
    }],
    text: {
      en: { title: 'Mobile app', hint: 'Highlight details in a portrait screenshot.' },
      zh: { title: '手机应用', hint: '用竖屏截图讲清楚操作细节。' },
    },
  },
  walkthrough: {
    theme: 'minimal',
    shots: [{
      ...dashboard,
      points: [dashboard.points[1]],
      captions: { en: ['Choose a project'], zh: ['选择一个项目'] },
    }, {
      asset: 'example-detail.svg', name: 'almanac-project.png',
      points: [
        { x: 0.74, y: 0.33, zoom: 1.8, hold: 1.25, label: '' },
        { x: 0.49, y: 0.68, zoom: 1.6, hold: 1.25, label: '' },
      ],
      captions: { en: ['Check progress', 'See the next task'], zh: ['查看进度', '找到下一项任务'] },
    }],
    text: {
      en: { title: 'Two-screen walkthrough', hint: 'Start on the dashboard, then open a project.' },
      zh: { title: '双截图导览', hint: '从项目看板过渡到单个项目的详情。' },
    },
  },
  ai: {
    theme: 'dark',
    shots: [{
      asset: 'example-terminal.svg', name: 'trail-terminal.png', points: [],
      captions: { en: [], zh: [] },
    }],
    text: {
      en: { title: 'AI focus suggestions', hint: 'Generate editable zoom targets from a terminal screenshot.' },
      zh: { title: 'AI 推荐焦点', hint: '从终端截图的文字生成可编辑的缩放焦点。' },
    },
  },
} satisfies Record<string, Example>

export type ExampleId = keyof typeof examples
export const exampleIds = Object.keys(examples) as ExampleId[]
export const defaultExample: ExampleId = 'almanac'

export function exampleFromUrl(url: URL): ExampleId {
  const id = url.searchParams.get('example')
  return id && Object.hasOwn(examples, id) ? id as ExampleId : defaultExample
}

export function exampleLink(base: URL, id: ExampleId | null) {
  const url = new URL(base)
  if (id && id !== defaultExample) url.searchParams.set('example', id)
  else url.searchParams.delete('example')
  return url
}

export function exampleShots(id: ExampleId, lang: Language) {
  return examples[id].shots.map(({ asset, name, points, captions }) => ({
    asset, name, points: points.map((point, index) => ({ ...point, label: captions[lang][index] })),
  }))
}
