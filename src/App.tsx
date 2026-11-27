import { useEffect, useRef, useState } from 'react'
import Peer, { type MediaConnection } from 'peerjs'

function App() {
  const [myPeerId, setMyPeerId] = useState<string>('')
  const [remotePeerId, setRemotePeerId] = useState<string>('')
  const [status, setStatus] = useState<string>('カメラとマイクを準備中...')
  const [isCalling, setIsCalling] = useState<boolean>(false)

  const myVideoRef = useRef<HTMLVideoElement | null>(null)
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null)
  const peerRef = useRef<Peer | null>(null)
  const localStreamRef = useRef<MediaStream | null>(null)
  const currentCallRef = useRef<MediaConnection | null>(null)

  useEffect(() => {
    let isMounted = true

    const init = async () => {
      try {
        // 1. カメラとマイクの映像・音声を取得
        const stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: true,
        })
        if (!isMounted) return

        localStreamRef.current = stream
        if (myVideoRef.current) {
          myVideoRef.current.srcObject = stream
        }

        // 2. PeerJS に接続して自分のIDを発行
        const peer = new Peer()
        peerRef.current = peer

        peer.on('open', (id) => {
          if (!isMounted) return
          setMyPeerId(id)
          setStatus('待機中（自分のIDを相手に伝えてください）')
        })

        // 3. 相手から着信があったときの処理
        peer.on('call', (call) => {
          setStatus('着信中... 通話を開始します')
          call.answer(stream)
          setupCallEvents(call)
        })

        peer.on('error', (err) => {
          setStatus(`エラー: ${err.message}`)
        })
      } catch (err) {
        setStatus('カメラ・マイクの許可が必要です。ブラウザの設定を確認してください。')
        console.error(err)
      }
    }

    init()

    return () => {
      isMounted = false
      currentCallRef.current?.close()
      peerRef.current?.destroy()
      localStreamRef.current?.getTracks().forEach((track) => track.stop())
    }
  }, [])

  // 通話中の映像受信・切断イベントの設定
  const setupCallEvents = (call: MediaConnection) => {
    currentCallRef.current = call
    setIsCalling(true)

    call.on('stream', (remoteStream) => {
      setStatus('通話中')
      if (remoteVideoRef.current) {
        remoteVideoRef.current.srcObject = remoteStream
      }
    })

    call.on('close', () => {
      endCall()
    })
  }

  // 相手のIDを指定して発信する
  const startCall = () => {
    if (!peerRef.current || !localStreamRef.current || !remotePeerId.trim()) return
    setStatus('発信中...')
    const call = peerRef.current.call(remotePeerId.trim(), localStreamRef.current)
    setupCallEvents(call)
  }

  // 通話を終了する
  const endCall = () => {
    currentCallRef.current?.close()
    currentCallRef.current = null
    setIsCalling(false)
    setStatus('通話を終了しました')
    if (remoteVideoRef.current) {
      remoteVideoRef.current.srcObject = null
    }
  }

  // 自分のIDをクリップボードにコピー
  const copyMyId = () => {
    if (!myPeerId) return
    navigator.clipboard.writeText(myPeerId)
    setStatus('自分のIDをコピーしました！')
  }

  return (
    <div className="min-h-screen bg-slate-900 text-white p-6">
      <div className="max-w-4xl mx-auto space-y-6">
        <header className="border-b border-slate-700 pb-4">
          <h1 className="text-2xl font-bold">PeerJS ビデオ通話</h1>
          <p className="text-sm text-sky-400 mt-1">状態: {status}</p>
        </header>

        {/* ID表示・発信エリア */}
        <div className="grid md:grid-cols-2 gap-4 bg-slate-800 p-4 rounded-xl">
          <div>
            <p className="text-xs text-slate-400 mb-1">あなたのID</p>
            <div className="flex gap-2">
              <input
                type="text"
                readOnly
                value={myPeerId || '発行中...'}
                className="w-full bg-slate-900 border border-slate-700 rounded px-3 py-2 text-sm font-mono"
              />
              <button
                onClick={copyMyId}
                disabled={!myPeerId}
                className="bg-slate-700 hover:bg-slate-600 disabled:opacity-50 px-3 py-2 rounded text-sm shrink-0"
              >
                コピー
              </button>
            </div>
          </div>

          <div>
            <p className="text-xs text-slate-400 mb-1">通話したい相手のID</p>
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="相手のIDを貼り付け"
                value={remotePeerId}
                onChange={(e) => setRemotePeerId(e.target.value)}
                disabled={isCalling}
                className="w-full bg-slate-900 border border-slate-700 rounded px-3 py-2 text-sm font-mono"
              />
              {!isCalling ? (
                <button
                  onClick={startCall}
                  disabled={!remotePeerId.trim() || !myPeerId}
                  className="bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 px-4 py-2 rounded text-sm font-bold shrink-0"
                >
                  発信
                </button>
              ) : (
                <button
                  onClick={endCall}
                  className="bg-rose-600 hover:bg-rose-500 px-4 py-2 rounded text-sm font-bold shrink-0"
                >
                  切断
                </button>
              )}
            </div>
          </div>
        </div>

        {/* 映像表示エリア */}
        <div className="grid md:grid-cols-2 gap-4">
          <div className="bg-black rounded-xl overflow-hidden border border-slate-700 relative aspect-video">
            <video
              ref={myVideoRef}
              autoPlay
              playsInline
              muted
              className="w-full h-full object-cover"
            />
            <span className="absolute bottom-2 left-2 bg-black/60 text-xs px-2 py-1 rounded">
              自分（ハウリング防止のため消音）
            </span>
          </div>

          <div className="bg-black rounded-xl overflow-hidden border border-slate-700 relative aspect-video">
            <video
              ref={remoteVideoRef}
              autoPlay
              playsInline
              className="w-full h-full object-cover"
            />
            <span className="absolute bottom-2 left-2 bg-black/60 text-xs px-2 py-1 rounded">
              相手
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}

export default App