import type { AppData, PublicSettings } from '../../../shared/types'
import { localDateKey } from './utils'

export function createDemoSettings(): PublicSettings {
  return {
    baseUrl: 'https://api.deepseek.com/v1',
    model: 'deepseek-chat',
    temperature: 0.7,
    hasApiKey: true,
    apiKeyHint: '••••demo',
    profile: {
      userName: '小满',
      theme: 'light',
      enterToSend: true,
      responseStyle: 'balanced',
      includeMoodContext: true,
      crisisBanner: true
    }
  }
}

export function createDemoData(includeSessions = true): AppData {
  const now = new Date()
  const at = (minutesAgo: number): string =>
    new Date(now.getTime() - minutesAgo * 60_000).toISOString()
  const dayKey = (offset: number): string => {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - offset)
    return localDateKey(date)
  }

  const sessionId = 'demo-sleep-session'
  const sessions = includeSessions
    ? [
        {
          id: sessionId,
          title: '最近总是睡不好',
          createdAt: at(46),
          updatedAt: at(18),
          messages: [
            {
              id: 'demo-m1',
              role: 'user' as const,
              content:
                '最近总是睡不好。明明很累，一躺下脑子里就开始转，停不下来。',
              createdAt: at(46)
            },
            {
              id: 'demo-m2',
              role: 'assistant' as const,
              content:
                '听起来你已经累了一阵子，身体想休息，脑子却还像在值班。那种“越困越清醒”的感觉，确实很磨人。\n\n我们先不急着把它当成一个要马上修好的问题。我想知道，那些停不下来的念头，更多是在担心明天的事，还是在反复想已经发生过的事？',
              createdAt: at(45)
            },
            {
              id: 'demo-m3',
              role: 'user' as const,
              content:
                '会一直想明天工作上的事，怕自己做不好。越想越清醒，然后又怪自己怎么还睡不着。',
              createdAt: at(21)
            },
            {
              id: 'demo-m4',
              role: 'assistant' as const,
              content:
                '原来不只是睡不着，还有一层“怎么连睡都做不好”的自责。身体已经很累了，心里却还在加班，这真的不容易。\n\n有时候，越想命令自己“快点睡”，大脑反而越警觉。可以试试把明天的事先放在纸上：睡前花五分钟，把担心的、要做的写下来，告诉自己“已经记下了，明天再处理”。\n\n今晚，你愿意先不要求自己立刻睡着，只是躺下来，把注意力放在被子接触身体的触感上吗？',
              createdAt: at(20)
            }
          ]
        }
      ]
    : []

  const moods = [3, 2, 4, 3, 2, 3, 4, 4, 3].map((score, index) => ({
    date: dayKey(index),
    score: score as 1 | 2 | 3 | 4 | 5,
    emotions:
      index === 0
        ? ['疲惫', '有压力']
        : index === 1
          ? ['焦虑', '失眠']
          : index === 2
            ? ['平静', '感激']
            : ['疲惫'],
    note: index === 0 ? '工作有点多，但下班路上看到了很漂亮的晚霞。' : '',
    createdAt: at(index * 1440)
  }))

  return {
    version: 1,
    sessions,
    moods,
    activeSessionId: includeSessions ? sessionId : null
  }
}

export function demoMoodContext(): string {
  return `${localDateKey()}：疲惫、有压力（3/5）`
}
