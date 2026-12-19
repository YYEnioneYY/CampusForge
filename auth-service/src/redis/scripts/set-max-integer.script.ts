export const SET_MAX_INTEGER_SCRIPT = `
local current = redis.call('GET', KEYS[1])
local ttlMs = tonumber(ARGV[2])

if current then
  if not string.match(current, '^%d+$') or tonumber(current) > 9007199254740991 then
    return redis.error_reply('Invalid stored integer')
  end

  local remainingMs = redis.call('PTTL', KEYS[1])

  if remainingMs == -1 then
    return redis.error_reply('Expected an expiring key')
  end

  if tonumber(current) >= tonumber(ARGV[1]) then
    if ttlMs > remainingMs then
      return redis.call('PEXPIRE', KEYS[1], ttlMs)
    end

    return 0
  end

  ttlMs = math.max(ttlMs, remainingMs)
end

redis.call('SET', KEYS[1], ARGV[1], 'PX', ttlMs)

return 1
`;