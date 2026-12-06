import type { Language } from './i18n.ts'
import { sample } from './scene.ts'
import type { Project } from './scene.ts'

export const examples = {
  almanac: {
    asset: 'example.svg',
    name: 'almanac-example.png',
    project: sample,
    text: {
      en: { title: 'Project dashboard', hint: 'Show what people can do in a web app.' },
      zh: { title: '项目看板', hint: '带读者看网页应用里的常用功能。' },
    },
    captions: {
      en: ['Track your work', 'Plan what’s next', 'Jump to a project'],
      zh: ['跟踪工作进度', '规划下一步', '跳转到项目'],
    },
  },
  terminal: {
    asset: 'example-terminal.svg',
    name: 'trail-terminal.png',
    project: {
      version: 1, theme: 'dark',
      points: [
        { x: 0.29, y: 0.25, zoom: 1.8, hold: 1.25, label: '' },
        { x: 0.37, y: 0.51, zoom: 1.8, hold: 1.25, label: '' },
        { x: 0.3, y: 0.81, zoom: 1.9, hold: 1.25, label: '' },
      ],
    },
    text: {
      en: { title: 'Terminal command', hint: 'Walk through a command and its output.' },
      zh: { title: '终端命令', hint: '依次展示使用命令和输出结果。' },
    },
    captions: {
      en: ['Run the check', 'Scan the results', 'Find the report'],
      zh: ['运行检查', '查看扫描结果', '找到报告'],
    },
  },
  mobile: {
    asset: 'example-mobile.svg',
    name: 'fieldnotes-mobile.png',
    project: {
      version: 1, theme: 'gradient',
      points: [
        { x: 0.49, y: 0.31, zoom: 1.5, hold: 1.25, label: '' },
        { x: 0.48, y: 0.59, zoom: 1.5, hold: 1.25, label: '' },
        { x: 0.83, y: 0.9, zoom: 1.7, hold: 1.25, label: '' },
      ],
    },
    text: {
      en: { title: 'Mobile app', hint: 'Highlight details in a portrait screenshot.' },
      zh: { title: '手机应用', hint: '用竖屏截图讲清楚操作细节。' },
    },
    captions: {
      en: ['Open today’s walk', 'Review recent notes', 'Add an entry'],
      zh: ['查看今天的路线', '回顾最近的笔记', '添加一条记录'],
    },
  },
} satisfies Record<string, {
  asset: string; name: string; project: Project;
  text: Record<Language, { title: string; hint: string }>;
  captions: Record<Language, string[]>;
}>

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

export function exampleProject(id: ExampleId, lang: Language): Project {
  const { project, captions } = examples[id]
  return { ...project, points: project.points.map((point, index) => ({ ...point, label: captions[lang][index] })) }
}
