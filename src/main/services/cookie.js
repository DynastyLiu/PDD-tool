const { session } = require('electron')

async function getCookies(args) {
  const { partition, domain } = args
  const ses = session.fromPartition(partition)
  const cookies = await ses.cookies.get({ domain })
  return cookies
}

async function setCookies(args) {
  const { partition, cookies } = args
  if (!Array.isArray(cookies)) {
    throw new Error('传入的cookies不是数组类型')
  }

  const targetSession = session.fromPartition(partition)
  let error = null

  try {
    for (const cookie of cookies) {
      if (typeof cookie.name !== 'string' || typeof cookie.value !== 'string') {
        console.warn('无效的cookie数据，跳过:', cookie)
        continue
      }

      let domain = cookie.domain
      if (domain) {
        if (domain.startsWith('.')) {
          domain = domain.slice(1)
        }
        if (!domain.includes('.')) {
          console.warn(`无效的域名 ${domain}，移除Domain属性`)
          domain = undefined
        }
      }

      const protocol = cookie.secure ? 'https:' : 'http:'
      const urlDomain = domain || 'localhost'
      const url = `${protocol}//${urlDomain}${cookie.path || '/'}`

      const sanitizedCookie = {
        ...cookie,
        url,
        ...(domain && { domain })
      }

      try {
        await targetSession.cookies.set(sanitizedCookie)
        console.log(`成功设置cookie: ${sanitizedCookie.name}`)
      } catch (setError) {
        console.error(`设置cookie ${sanitizedCookie.name}时出错:`, setError)
      }
    }
    console.log('批量设置cookies成功')
  } catch (err) {
    console.error('批量设置cookies时出错:', err)
    error = err
  }

  return { error }
}

async function clearSession(args) {
  const { partition } = args
  const currentSession = session.fromPartition(partition)

  try {
    await currentSession.clearStorageData({
      storages: [
        'appcache',
        'cookies',
        'filesystem',
        'indexdb',
        'localstorage',
        'shadercache',
        'websql',
        'serviceworkers'
      ]
    })
    console.log(`成功清除Session分区 ${partition} 的数据`)
  } catch (error) {
    console.error(`清除Session分区 ${partition} 的数据时出错:`, error)
    throw error
  }

  try {
    await currentSession.clearCache()
    console.log(`成功清除Session分区 ${partition} 的网络缓存`)
  } catch (error) {
    console.error(`清除Session分区 ${partition} 的网络缓存时出错:`, error)
    throw error
  }
}

module.exports = {
  getCookies,
  setCookies,
  clearSession
}