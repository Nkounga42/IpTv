import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Volume2, VolumeX, ChevronUp, ChevronDown, List, Heart, Maximize2, ChevronLeft, ChevronRight, Play, Pause, Tv, Menu } from 'lucide-react';

interface Channel {
  name: string;
  url: string;
}

const VideoPlayer: React.FC = () => {
  const [channels, setChannels] = useState<Channel[]>([]);
  const [currentChannelIndex, setCurrentChannelIndex] = useState(0);
  const [volume, setVolume] = useState(0.7);
  const [isPlaying, setIsPlaying] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showControls, setShowControls] = useState(true);
  const [showChannels, setShowChannels] = useState(true);
  const controlsTimeout = useRef<NodeJS.Timeout>();
  const videoRef = useRef<HTMLVideoElement>(null);

  const handleMouseMove = useCallback(() => {
    setShowControls(true);
    clearTimeout(controlsTimeout.current);
    controlsTimeout.current = setTimeout(() => setShowControls(false), 3000);
  }, []);

  const handleChannelSelect = async (index: number) => {
    // Mettre à jour l'état immédiatement pour éviter les changements multiples
    setCurrentChannelIndex(index);
    setIsPlaying(true);

    if (!videoRef.current) return;

    const videoElement = videoRef.current;

    try {
      // Arrêter la lecture actuelle et réinitialiser la source
      videoElement.pause();
      videoElement.removeAttribute('src');
      videoElement.load();

      // Créer un nouvel objet vidéo pour forcer la libération des ressources
      const newVideo = document.createElement('video');
      newVideo.src = channels[index].url;
      newVideo.playsInline = true;

      // Attendre que la vidéo soit chargée
      await new Promise<void>((resolve, reject) => {
        const onCanPlay = () => {
          newVideo.removeEventListener('canplay', onCanPlay);
          newVideo.removeEventListener('error', onError);
          resolve();
        };

        const onError = (e: Event) => {
          newVideo.removeEventListener('canplay', onCanPlay);
          newVideo.removeEventListener('error', onError);
          reject(new Error('Erreur de chargement de la vidéo'));
        };

        newVideo.addEventListener('canplay', onCanPlay, { once: true });
        newVideo.addEventListener('error', onError, { once: true });
      });

      // Mettre à jour la source de la vidéo principale
      if (videoRef.current) {
        videoRef.current.src = channels[index].url;
        await videoRef.current.play();
        setError(null);
      }

      // Nettoyer la vidéo temporaire
      newVideo.removeAttribute('src');
      newVideo.load();

    } catch (error) {
      const err = error as Error;
      if (err.name !== 'AbortError') {
        console.error('Erreur de lecture:', err);
        setError(`Erreur de lecture: ${err.message}`);
        setIsPlaying(false);
      }
    }
  };

  // Charger la playlist M3U8
  useEffect(() => {
    const loadPlaylist = async () => {
      try {
        // Exemple de playlist M3U8 - Remplacez par votre URL
        const defaultPlaylist = `#EXTM3U
#EXTINF:-1,France 24 (Français)
https://africa24.vedge.infomaniak.com/livecast/ik:africa24/manifest.m3u8
#EXTINF:-1,BFM TV
https://live-20minutestv.digiteka.com/1961167769/index.m3u8`;

        const parseM3U8 = (content: string) => {
          const lines = content.split('\n');
          const channelsList: Channel[] = [];

          for (let i = 0; i < lines.length; i++) {
            if (lines[i].startsWith('#EXTINF:')) {
              const name = lines[i].includes(',')
                ? lines[i].split(',').slice(1).join(',').trim()
                : `Channel ${channelsList.length + 1}`;

              // Trouver la prochaine ligne non vide qui n'est pas un tag
              let j = i + 1;
              while (j < lines.length && (lines[j].trim() === '' || lines[j].startsWith('#'))) {
                j++;
              }

              if (j < lines.length) {
                const url = lines[j].trim();
                if (url && !url.startsWith('#')) {
                  channelsList.push({ name, url });
                }
              }
            }
          }

          return channelsList;
        };

        // Pour l'exemple, on utilise la playlist par défaut
        const channelsList = parseM3U8(defaultPlaylist);

        if (channelsList.length === 0) {
          throw new Error('Aucune chaîne valide trouvée dans la playlist');
        }

        setChannels(channelsList);
        setError(null);
      } catch (err) {
        console.error('Erreur lors du chargement de la playlist:', err);
        setError('Impossible de charger la playlist. Vérifiez votre connexion Internet.');
      }
    };

    loadPlaylist();
  }, []);
  // Ajoutez ces états en haut du composant
  const [isMuted, setIsMuted] = useState(false);
  const [showVolumeSlider, setShowVolumeSlider] = useState(false);
  const volumeSliderRef = useRef<HTMLDivElement>(null);

  // Ajoutez ces fonctions utilitaires
  const toggleMute = () => {
    if (videoRef.current) {
      videoRef.current.muted = !isMuted;
      setIsMuted(!isMuted);
    }
  };

  const handleVolumeChange = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!volumeSliderRef.current) return;

    const rect = volumeSliderRef.current.getBoundingClientRect();
    const clickPosition = e.clientX - rect.left;
    const newVolume = Math.min(1, Math.max(0, clickPosition / rect.width));

    setVolume(newVolume);
    if (videoRef.current) {
      videoRef.current.volume = newVolume;
      videoRef.current.muted = false;
      setIsMuted(false);
    }
  };
  // Gestion des touches du clavier
  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    if (!videoRef.current) return;

    // Réinitialiser le timer pour cacher les contrôles
    if (showControls) {
      clearTimeout(controlsTimeout.current);
      controlsTimeout.current = setTimeout(() => setShowControls(false), 3000);
    } else {
      setShowControls(true);
    }

    switch (e.key) {
      case 'ArrowUp':
        e.preventDefault();
        setCurrentChannelIndex(prev => (prev + 1) % channels.length);
        break;
      case 'ArrowDown':
        e.preventDefault();
        setCurrentChannelIndex(prev => (prev - 1 + channels.length) % channels.length);
        break;
      case 'ArrowLeft':
        e.preventDefault();
        setVolume(prev => {
          const newVolume = Math.max(0, prev - 0.1);
          return Math.round(newVolume * 10) / 10; // Arrondir à 1 décimale
        });
        break;
      case 'ArrowRight':
        e.preventDefault();
        setVolume(prev => {
          const newVolume = Math.min(1, prev + 0.1);
          return Math.round(newVolume * 10) / 10; // Arrondir à 1 décimale
        });
        break;
      case ' ':
      case 'Enter':
        e.preventDefault();
        if (videoRef.current.paused) {
          videoRef.current.play().catch(err => {
            console.error('Erreur lors de la lecture:', err);
            setError('Impossible de lire la vidéo. La chaîne est peut-être hors ligne.');
          });
          setIsPlaying(true);
        } else {
          videoRef.current.pause();
          setIsPlaying(false);
        }
        break;
      case 'f':
      case 'F':
        e.preventDefault();
        if (document.fullscreenElement) {
          document.exitFullscreen().catch(err => console.error('Erreur sortie plein écran:', err));
        } else {
          videoRef.current.requestFullscreen().catch(err => console.error('Erreur plein écran:', err));
        }
        break;
      default:
        break;
    }
  }, [channels.length, showControls]);

  // Mettre en place les écouteurs d'événements
  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);

    // Démarrer avec les contrôles visibles, puis les cacher après 3 secondes
    controlsTimeout.current = setTimeout(() => setShowControls(false), 3000);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      if (controlsTimeout.current) {
        clearTimeout(controlsTimeout.current);
      }
    };
  }, [handleKeyDown]);

  // Mettre à jour le volume
  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.volume = volume;
    }
  }, [volume]);

  // Gestion des erreurs de lecture vidéo
  const handleError = useCallback(() => {
    if (videoRef.current) {
      console.error('Erreur de lecture vidéo:', videoRef.current.error);
      setError('Erreur de lecture. La chaîne est peut-être indisponible.');
    }
  }, []);

  // Gestion du chargement de la vidéo
  const handleLoadedData = useCallback(() => {
    if (videoRef.current) {
      videoRef.current.play().catch(err => {
        console.error('Erreur de lecture automatique:', err);
        setError('Lecture automatique désactivée. Appuyez sur Entrée pour lire.');
      });
    }
  }, []);



  if (channels.length === 0) {
    return (
      <div className="video-container">
        <div className="loading">Chargement de la playlist...</div>
      </div>
    );
  }

  const currentChannel = channels[currentChannelIndex];

  return (
    <div className="flex h-screen bg-black relative overflow-hidden">
      <div
        onMouseMove={handleMouseMove}
        onMouseLeave={() => setShowControls(false)}
        className={`${showChannels ? 'right-0' : '-right-full'} w-[350px] z-20 absolute backdrop-blur-xl bg-gray-900/30 top-0 bottom-0 text-white overflow-y-auto transition-all duration-300`}>
        <h2 className="text-xl font-bold p-4 bg-gray-800/30">Chaînes</h2>
        <div className="">
          {channels.map((channel, index) => (
            <div
              key={index}
              onClick={() => handleChannelSelect(index)}
              className={`p-6 py-3 cursor-pointer hover:bg-gray-700 transition-colors border-b-gray-900/30 ${currentChannelIndex === index ? 'bg-blue-600/30' : ''}`}
            >

              <span className='mr-4'>{index}</span> {channel.name}
            </div>
          ))}
        </div>
      </div>

      {/* Conteneur principal vidéo */}
      <div
        className={`flex-1 relative ${!showChannels ? 'w-full' : ''}`}
        onMouseMove={handleMouseMove}
        onMouseLeave={() => setShowControls(false)}
      >

        <video
          className='h-screen w-screen'
          ref={videoRef}
          key={currentChannelIndex}
          src={currentChannel.url}
          autoPlay
          playsInline
          controls={false}
          onError={handleError}
          onLoadedData={handleLoadedData}
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
        />
        <div className='h-screen w-screen fl ex items-center align-center' >
          {error ??
            <div className="video-container">
              <div className="error-message">
                <h2>Erreur</h2>
                <p>{error}</p>
                <button
                  className="control-btn"
                  onClick={() => window.location.reload()}
                >
                  Réessayer
                </button>
              </div>
            </div>
          }
        </div>
        {showControls &&
          <>
            <div className={`bg-gray-900/20 backdrop-blur-xl left-1/2 top-5 rounded-full transform -translate-x-1/2  absolute`}>

              <div
                ref={volumeSliderRef}
                className={` bot tom -full  w-24 h-2  bg-gray-900/30 m-5 rounded-full backdrop-blur-xl   overflow-hidden cursor-pointer transition-opacity duration-200 `}
                onClick={handleVolumeChange}
              >
                <div
                  className="h-full bg-blue-500 transition delay-500 duration-2000 ease-in-out"
                  style={{ width: `${isMuted ? 0 : volume * 100}%` }}
                ></div>
              </div>
            </div>

            <div className={`absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/90 to-transparent p-4 ${showChannels ? 'w-[calc(100%-350px)]' : 'w-full'}`}>
              <div className={`flex items-center justify-between mb-2 transition-opacity duration-300`}>
                <div className="text-white font-medium flex items-center gap-2 backdrop-blur-xl bg-gray-900/30 p-5 rounded-full">
                  <Tv size={20} className="text-blue-400" />
                  <span>{currentChannel.name.split(' ')[0].toUpperCase()} . {currentChannelIndex + 1}</span>
                </div>

                <div className="flex items-center gap-4">

                  <div className="relative">
                    <button
                      className="text-white hover:text-blue-400 transition-colors backdrop-blur-xl bg-gray-900/30 p-5 rounded-full"
                      onClick={toggleMute}
                      onMouseEnter={() => setShowVolumeSlider(true)}
                      onMouseLeave={() => setShowVolumeSlider(false)}
                    >
                      {isMuted || volume === 0 ? <VolumeX size={20} /> : <Volume2 size={20} />}
                    </button>


                  </div>
                  <button
                    className="text-white hover:text-blue-400 transition-colors backdrop-blur-xl bg-gray-900/30 p-5 rounded-full"
                    onClick={() => {
                      const newIndex = (currentChannelIndex - 1 + channels.length) % channels.length;
                      setCurrentChannelIndex(newIndex);
                    }}
                  >
                    <ChevronUp size={20} />
                  </button>
                  <button
                    className="text-white hover:text-blue-400 transition-colors backdrop-blur-xl bg-gray-900/30 p-5 rounded-full"
                    onClick={() => {
                      const newIndex = (currentChannelIndex + 1) % channels.length;
                      setCurrentChannelIndex(newIndex);
                    }}
                  >
                    <ChevronDown size={20} />
                  </button>
                  <button
                    className="text-white hover:text-blue-400 transition-colors backdrop-blur-xl bg-gray-900/30 p-5 rounded-full"
                    onClick={() => setShowChannels(!showChannels)}
                  >
                    {showChannels ? <List size={20} /> : <Menu size={20} />}
                  </button>
                  <button className="text-white hover:text-blue-400 transition-colors backdrop-blur-xl bg-gray-900/30 p-5 rounded-full">
                    <Heart size={20} />
                  </button>
                  <button
                    className="text-white hover:text-blue-400 transition-colors  backdrop-blur-xl bg-gray-900/30 p-5 rounded-full"
                    onClick={() => {
                      if (document.fullscreenElement) {
                        document.exitFullscreen().catch(console.error);
                      } else {
                        document.documentElement.requestFullscreen().catch(console.error);
                      }
                    }}
                  >
                    <Maximize2 size={20} />
                  </button>
                </div>
              </div>
            </div> </>
        }
      </div>
    </div>
  );
};

export default VideoPlayer;
