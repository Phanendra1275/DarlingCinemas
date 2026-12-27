import {useState,useRef,useEffect,useCallback} from 'react';

export function parseGoogleDriveUrl(url: string) {
  try {
    const parsedUrl = new URL(url);
    if (parsedUrl.hostname === 'drive.google.com') {
      const match = url.match(/(?:drive\.google\.com\/(?:file\/d\/|open\?id=)|drive\.google\.com\/uc\?(?:export=download&)?id=)([-_A-Za-z0-9]+)/);
      if (match) {
        return { type: 'google-drive', fileId: match[1], originalUrl: url };
      }
    }
    return { type: 'direct', url: url };
  } catch {
    return { type: 'invalid' };
  }
}

export function useLocalVideo(){
  const [videoElement,setVideoElement]=useState<HTMLVideoElement|null>(null),[isPlaying,setIsPlaying]=useState(false),[progress,setProgress]=useState(0),[duration,setDuration]=useState(0),[volume,setVolume]=useState(1),[isMuted,setIsMuted]=useState(false),[playbackRate,setPlaybackRate]=useState(1),[isLooping,setIsLooping]=useState(false),[filename,setFilename]=useState<string|null>(null),[status,setStatus]=useState<'idle'|'loading'|'ready'|'error'>('idle'),[error,setError]=useState('');
  const objectUrl=useRef<string|null>(null),streamRef=useRef<MediaStream|null>(null),isLocalScreenShare=useRef(false),cancelCandidate=useRef<(()=>void)|null>(null),generation=useRef(0),autoplayBlocked=useRef(false);

  useEffect(()=>{
    const el=document.createElement('video');
    el.playsInline=true;
    el.setAttribute('playsinline', 'true');
    el.setAttribute('webkit-playsinline', 'true');
    el.preload='auto';
    el.crossOrigin='anonymous';
    el.style.position='fixed';
    el.style.top='0';
    el.style.left='0';
    el.style.width='1px';
    el.style.height='1px';
    el.style.opacity='0.001';
    el.style.pointerEvents='none';
    el.style.zIndex='-99999';
    document.body.appendChild(el);

    const sync=()=>{
      setProgress(el.currentTime);
      setDuration(Number.isFinite(el.duration)?el.duration:0);
      setIsPlaying(!el.paused&&!el.ended);
      setVolume(el.volume);
      setIsMuted(el.muted);
      setPlaybackRate(el.playbackRate);
      setIsLooping(el.loop);
    };
    const ready=()=>{sync();setStatus('ready');};
    const fail=()=>{
      // Don't override error state if we are already in fallback mode
      setStatus((prev) => prev === 'error' ? 'error' : 'error');
      setError((prev) => prev || 'Your browser could not decode this video. Try MP4 (H.264/AAC) or WebM.');
    };
    const events=['timeupdate','durationchange','play','pause','ended','volumechange','ratechange'];
    events.forEach(e=>el.addEventListener(e,sync));
    el.addEventListener('canplay',ready);
    el.addEventListener('error',fail);

    const unlockAutoplay = (e: Event) => {
      if (!el) return;
      // Never override an explicit user pause/control interaction
      const target = e.target as HTMLElement | null;
      const isControl = Boolean(target?.closest?.('button, input, select, textarea, [data-ui-control]'));
      if (el.paused && (el.srcObject || el.src) && (autoplayBlocked.current || (el as HTMLVideoElement & { _autoplayBlocked?: boolean })._autoplayBlocked) && !isControl) {
        autoplayBlocked.current = false;
        (el as HTMLVideoElement & { _autoplayBlocked?: boolean })._autoplayBlocked = false;
        el.play().catch(() => {
          autoplayBlocked.current = true;
        });
      }
      if (el.muted && (el as HTMLVideoElement & { _autoMuted?: boolean })._autoMuted && !isControl) {
        el.muted = false;
        (el as HTMLVideoElement & { _autoMuted?: boolean })._autoMuted = false;
        setIsMuted(false);
      }
    };
    window.addEventListener('click', unlockAutoplay, { passive: true });
    window.addEventListener('touchstart', unlockAutoplay, { passive: true });
    window.addEventListener('pointerdown', unlockAutoplay, { passive: true });
    window.addEventListener('keydown', unlockAutoplay, { passive: true });

    setVideoElement(el);
    return()=>{
      generation.current++;
      cancelCandidate.current?.();
      window.removeEventListener('click', unlockAutoplay);
      window.removeEventListener('touchstart', unlockAutoplay);
      window.removeEventListener('pointerdown', unlockAutoplay);
      window.removeEventListener('keydown', unlockAutoplay);
      events.forEach(e=>el.removeEventListener(e,sync));
      el.removeEventListener('canplay',ready);
      el.removeEventListener('error',fail);
      el.pause();
      el.srcObject=null;
      el.removeAttribute('src');
      el.load();
      if(el.parentNode){
        el.parentNode.removeChild(el);
      }
      if(objectUrl.current)URL.revokeObjectURL(objectUrl.current);
      if(streamRef.current&&isLocalScreenShare.current){
        streamRef.current.getTracks().forEach(t=>t.stop());
      }
    };
  },[]);

  const clearMedia=useCallback(()=>{
    if(!videoElement)return;
    videoElement.pause();
    (videoElement as HTMLVideoElement & { _userPaused?: boolean; _autoplayBlocked?: boolean })._userPaused = false;
    (videoElement as HTMLVideoElement & { _userPaused?: boolean; _autoplayBlocked?: boolean })._autoplayBlocked = false;
    videoElement.removeAttribute('src');
    videoElement.srcObject=null;
    videoElement.load();
    if(objectUrl.current){URL.revokeObjectURL(objectUrl.current);objectUrl.current=null;}
    if(streamRef.current){
      if(isLocalScreenShare.current){
        streamRef.current.getTracks().forEach(t=>t.stop());
        isLocalScreenShare.current=false;
      }
      streamRef.current=null;
    }
  },[videoElement]);

  const loadStream=useCallback((stream:MediaStream, name='Host Cinema Stream')=>{
    if(!videoElement)return;
    if(videoElement.srcObject===stream&&streamRef.current===stream){
      if(videoElement.paused){
        videoElement.play().catch(()=>{
          videoElement.muted=true;
          (videoElement as any)._autoMuted = true;
          videoElement.play().catch(()=>{});
        });
      }
      return;
    }
    if(objectUrl.current){URL.revokeObjectURL(objectUrl.current);objectUrl.current=null;}
    videoElement.pause();
    (videoElement as HTMLVideoElement & { _userPaused?: boolean; _autoplayBlocked?: boolean })._userPaused = false;
    (videoElement as HTMLVideoElement & { _userPaused?: boolean; _autoplayBlocked?: boolean })._autoplayBlocked = false;
    videoElement.removeAttribute('src');
    streamRef.current=stream;
    videoElement.srcObject=stream;
    videoElement.play().catch(()=>{
      // If browser blocks unmuted playback, try muted and unlock on next non-control gesture
      autoplayBlocked.current=true;
      (videoElement as HTMLVideoElement & { _autoplayBlocked?: boolean })._autoplayBlocked = true;
      videoElement.muted=true;
      (videoElement as HTMLVideoElement & { _autoMuted?: boolean })._autoMuted = true;
      videoElement.play().then(()=>{
        autoplayBlocked.current=false;
        (videoElement as HTMLVideoElement & { _autoplayBlocked?: boolean })._autoplayBlocked = false;
      }).catch(e=>console.warn('Playback gesture needed:',e));
    });
    setFilename(name);
    setStatus('ready');
    setError('');
  },[videoElement]);

  const loadFile=useCallback((file:File)=>{
    if(!videoElement)return;
    cancelCandidate.current?.();
    const token=++generation.current;
    setError('');
    setStatus('loading');
    const url=URL.createObjectURL(file),candidate=document.createElement('video');
    candidate.preload='auto';
    let timer:ReturnType<typeof setTimeout>;
    let settled=false;
    const cleanup=()=>{clearTimeout(timer);candidate.removeEventListener('canplay',accept);candidate.removeEventListener('error',reject);candidate.removeAttribute('src');candidate.load();};
    const reject=()=>{if(settled)return;settled=true;cleanup();URL.revokeObjectURL(url);if(token===generation.current){setError('This file is unsupported or could not be read. Choose MP4, WebM, or a browser-supported MOV.');setStatus('error');}};
    const accept=()=>{if(settled||token!==generation.current)return;settled=true;cleanup();clearMedia();objectUrl.current=url;videoElement.src=url;videoElement.load();setProgress(0);setDuration(0);setFilename(file.name);cancelCandidate.current=null;};
    cancelCandidate.current=()=>{if(settled)return;settled=true;cleanup();URL.revokeObjectURL(url);};
    candidate.addEventListener('canplay',accept);
    candidate.addEventListener('error',reject);
    timer=setTimeout(reject,30000);
    candidate.src=url;
    candidate.load();
  },[videoElement,clearMedia]);

  const startScreenShare=useCallback(async()=>{
    if(!videoElement)return;
    cancelCandidate.current?.();
    const token=++generation.current;
    try{
      const stream=await navigator.mediaDevices.getDisplayMedia({video:{frameRate:{ideal:60}},audio:true});
      if(token!==generation.current){stream.getTracks().forEach(t=>t.stop());return;}
      clearMedia();
      isLocalScreenShare.current=true;
      streamRef.current=stream;
      videoElement.srcObject=stream;
      videoElement.play().catch(e=>console.warn(e));
      setFilename("Screen Share");
      setStatus('ready');
      stream.getVideoTracks()[0].addEventListener('ended',()=>{
        if(streamRef.current===stream)clearMedia();
      });
    }catch(err){
      if(token===generation.current){setError('Screen sharing was cancelled or denied.');setStatus('error');}
    }
  },[videoElement,clearMedia]);

  const loadUrl=useCallback(async(url:string)=>{
    if(!videoElement)return;
    cancelCandidate.current?.();
    const token=++generation.current;
    setError('');
    setStatus('loading');
    
    let resolvedUrl = url;
    const parsed = parseGoogleDriveUrl(url);

    if (parsed.type === 'invalid' && !url.startsWith('/') && !url.startsWith('http')) {
      setError('Please enter a valid video URL.');
      setStatus('error');
      return;
    }
    
    if(parsed.type === 'google-drive') {
      setFilename('Google Drive Video');
      resolvedUrl = `/api/drive-stream/${parsed.fileId}`;
    } else {
      setFilename(url === '/ad-banner.mp4' ? 'Ad Banner' : url);
    }

    if(token!==generation.current)return;

    if (parsed.type === 'google-drive') {
      try {
        const res = await fetch(resolvedUrl, { 
          method: 'GET',
          headers: { 'Range': 'bytes=0-0' }
        });
        if (!res.ok) {
          if (token!==generation.current) return;
          setError('This Google Drive video is private or unavailable. Please ensure it is shared as "Anyone with the link can view".');
          setStatus('error');
          return;
        }
      } catch (e) {
        if (token!==generation.current) return;
        setError('Network error while checking Google Drive video.');
        setStatus('error');
        return;
      }
    }

    const candidate=document.createElement('video');
    candidate.preload='auto';
    candidate.crossOrigin='anonymous';
    let timer:ReturnType<typeof setTimeout>;
    let settled=false;

    const cleanup=()=>{clearTimeout(timer);candidate.removeEventListener('canplay',accept);candidate.removeEventListener('error',reject);candidate.removeAttribute('src');candidate.load();};
    const reject=()=>{
      if(settled)return;
      settled=true;
      cleanup();
      if(token===generation.current){
        setError('This URL is unsupported, could not be read, or lacks CORS headers (Access-Control-Allow-Origin).');
        setStatus('error');
      }
    };
    const accept=()=>{if(settled||token!==generation.current)return;settled=true;cleanup();clearMedia();videoElement.crossOrigin='anonymous';videoElement.src=resolvedUrl;videoElement.load();setProgress(0);setDuration(0);cancelCandidate.current=null;};
    
    cancelCandidate.current=()=>{if(settled)return;settled=true;cleanup();};
    candidate.addEventListener('canplay',accept);
    candidate.addEventListener('error',reject);
    timer=setTimeout(reject,30000);
    candidate.src=resolvedUrl;
    candidate.load();
  },[videoElement,clearMedia]);

  const togglePlay=useCallback(()=>{
    if(!videoElement?.src&&!videoElement?.srcObject)return;
    const va = videoElement as HTMLVideoElement & { _autoplayBlocked?: boolean; _userPaused?: boolean };
    autoplayBlocked.current=false;
    va._autoplayBlocked = false;
    if(videoElement.paused){
      va._userPaused = false;
      void videoElement.play().catch(()=>{setError('Playback could not start. Tap play again or choose a supported video.');setStatus('error');});
    }else{
      va._userPaused = true;
      videoElement.pause();
    }
  },[videoElement]);

  const seek=useCallback((v:number)=>{
    if(videoElement&&Number.isFinite(videoElement.duration))videoElement.currentTime=Math.max(0,Math.min(v,videoElement.duration));
  },[videoElement]);

  const changeVolume=useCallback((v:number)=>{
    if(videoElement){videoElement.volume=Math.max(0,Math.min(v,1));if(v>0)videoElement.muted=false;}
  },[videoElement]);

  const toggleMute=useCallback(()=>{if(videoElement)videoElement.muted=!videoElement.muted;},[videoElement]);
  const changePlaybackRate=useCallback((v:number)=>{if(videoElement)videoElement.playbackRate=Math.max(.25,Math.min(v,4));},[videoElement]);
  const toggleLoop=useCallback(()=>{if(videoElement){videoElement.loop=!videoElement.loop;setIsLooping(videoElement.loop);}},[videoElement]);
  const dismissError=useCallback(()=>{setError('');setStatus(filename?'ready':'idle');},[filename]);

  return{
    videoElement,
    isPlaying,
    progress,
    duration,
    volume,
    isMuted,
    playbackRate,
    isLooping,
    filename,
    status,
    error,
    loadFile,
    loadUrl,
    loadStream,
    startScreenShare,
    togglePlay,
    seek,
    changeVolume,
    toggleMute,
    changePlaybackRate,
    toggleLoop,
    dismissError
  };
}
