import { useState } from 'react'
import Art from './Art'

// Wide (16:9) thumbnail, or a tall (9:16) one for Shorts. Real YouTube videos use
// their own thumbnail image; demo videos (or broken images) get generated artwork.
export default function Thumbnail({ video, tall = false }) {
  const [bad, setBad] = useState(false)
  if (video.thumb && !bad && !tall) {
    return <img src={video.thumb} alt="" loading="lazy" decoding="async" onError={() => setBad(true)} />
  }
  return tall ? (
    <Art seed={video.id} title={video.title} W={180} H={320} />
  ) : (
    <Art seed={video.id} title={video.title} W={320} H={180} />
  )
}
