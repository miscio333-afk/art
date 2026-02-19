/*
  Michel Formento Digital Exhibition
  Motion & Interactivity
  Audio Always On - No click required
*/

document.addEventListener('DOMContentLoaded', () => {
    // Browser compatibility check
    const isSafari = /^((?!chrome|android).)*safari/i.test(navigator.userAgent);
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);

    if (isSafari || isIOS) {
        console.warn('Safari/iOS detected - WebM videos may not play. Consider adding MP4 fallbacks.');
    }

    // Dynamic Easing for responsiveness
    const dynamicEase = "power4.out";

    // Initial Load Timeline (Faster & Snappier)
    const tl = gsap.timeline({
        defaults: {
            duration: 0.8,
            ease: dynamicEase
        }
    });

    tl.from(".canvas", { opacity: 0, duration: 1 })
        .from(".panel", { y: 60, opacity: 0, stagger: 0.05, ease: "power3.out" }, "-=0.6")
        .from(".top-nav > *", { y: -20, opacity: 0, stagger: 0.05 }, "-=0.4")
        .from(".content-stack > *", { y: 20, opacity: 0, stagger: 0.1 }, "-=0.4")
        .from(".bottom-bar", { opacity: 0, y: 10 }, "-=0.2");

    // Audio Management - Always On
    const introTrack = "audio/buongiorno.mp3";
    const audioPool = [
        "https://cdn.pixabay.com/audio/2026/01/08/audio_626068a6d9.mp3",
        "https://cdn.pixabay.com/audio/2026/01/08/audio_497c1cbf99.mp3",
        "https://cdn.pixabay.com/audio/2025/06/13/audio_51b79a8ede.mp3",
        "https://cdn.pixabay.com/audio/2025/09/23/audio_b25430b4d4.mp3",
        "https://cdn.pixabay.com/audio/2025/12/25/audio_0c9c005304.mp3"
    ];

    let currentAudio = null;
    let isBackgroundAudioPlaying = false;
    let introPlayed = false;

    // Web Audio API for VJ visualization
    let audioContext = null;
    let analyser = null;
    let dataArray = null;
    let timeDomainArray = null;
    let animationId = null;
    const laserBeams = document.querySelectorAll('.laser-beam');
    const activeSources = new Map(); // Track connected sources per element

    function initAudioContext() {
        if (!audioContext) {
            try {
                audioContext = new (window.AudioContext || window.webkitAudioContext)();
                analyser = audioContext.createAnalyser();
                analyser.fftSize = 512;
                analyser.smoothingTimeConstant = 0.7;
                const bufferLength = analyser.frequencyBinCount;
                dataArray = new Uint8Array(bufferLength);
                timeDomainArray = new Uint8Array(analyser.fftSize);
                console.log('Audio context initialized');
            } catch (e) {
                console.error('Failed to create audio context:', e);
            }
        }
        // Resume audio context if suspended (required after user interaction)
        if (audioContext && audioContext.state === 'suspended') {
            audioContext.resume();
        }
        return audioContext;
    }

    function connectAudioSource(audioElement) {
        const ctx = initAudioContext();
        if (!ctx) return;

        if (ctx.state === 'suspended') {
            ctx.resume().catch(() => { });
        }

        // Check if this element is already connected
        if (!activeSources.has(audioElement)) {
            try {
                const source = ctx.createMediaElementSource(audioElement);
                source.connect(analyser);
                analyser.connect(ctx.destination);
                activeSources.set(audioElement, source);
                console.log('Connected audio source:', audioElement.tagName);
            } catch (e) {
                console.log('Audio source connection failed (may already be connected):', e.message);
            }
        }
    }

    function updateLaserVisualization() {
        if (!analyser || !dataArray || !timeDomainArray) return;

        analyser.getByteTimeDomainData(timeDomainArray);
        analyser.getByteFrequencyData(dataArray);

        let volumeSum = 0;
        let bassSum = 0;
        let midSum = 0;
        let trebleSum = 0;

        const bassEnd = Math.floor(dataArray.length * 0.1);
        const midEnd = Math.floor(dataArray.length * 0.5);

        for (let i = 0; i < dataArray.length; i++) {
            volumeSum += dataArray[i];
            if (i < bassEnd) bassSum += dataArray[i];
            else if (i < midEnd) midSum += dataArray[i];
            else trebleSum += dataArray[i];
        }

        const averageVolume = volumeSum / dataArray.length / 255;
        const bassLevel = bassSum / bassEnd / 255;
        const midLevel = midSum / (midEnd - bassEnd) / 255;
        const trebleLevel = trebleSum / (dataArray.length - midEnd) / 255;

        laserBeams.forEach((beam, index) => {
            const phaseOffset = (index / laserBeams.length) * Math.PI * 2;
            const sampleIndex = Math.floor((Date.now() / 20 + index * 10) % timeDomainArray.length);
            const waveValue = timeDomainArray[sampleIndex];

            const amplitude = (waveValue - 128) / 128;
            const absAmplitude = Math.abs(amplitude);

            const freqBandSize = Math.floor(dataArray.length / laserBeams.length);
            const freqStart = index * freqBandSize;
            let freqIntensity = 0;
            for (let i = freqStart; i < freqStart + freqBandSize && i < dataArray.length; i++) {
                freqIntensity += dataArray[i];
            }
            freqIntensity = (freqIntensity / freqBandSize) / 255;

            const beatIntensity = (bassLevel * 0.5) + (midLevel * 0.3) + (trebleLevel * 0.2);
            const combinedIntensity = (absAmplitude * 0.7) + (freqIntensity * 0.3);

            const baseHeight = 1;
            const maxHeight = 80 + (bassLevel * 120);
            const height = baseHeight + (combinedIntensity * maxHeight);

            const centerY = 50;
            const waveDisplacement = amplitude * 30 * (1 + bassLevel * 2);
            const topPosition = centerY + waveDisplacement + (index * 8 - 16);

            const baseOpacity = 0.2;
            const opacity = baseOpacity + (combinedIntensity * 0.9) + (bassLevel * 0.3);

            const glowSize = 5 + (combinedIntensity * 60) + (bassLevel * 40);
            const glowOpacity = 0.2 + (combinedIntensity * 0.6);

            let hue = 45;
            if (index < 2) hue = 45 - (bassLevel * 10);
            else if (index > 3) hue = 50 + (trebleLevel * 15);
            else hue = 48 + (midLevel * 5);

            const saturation = 80 + (combinedIntensity * 20);
            const lightness = 50 + (combinedIntensity * 30) + (bassLevel * 20);

            const waveSkew = amplitude * 30 * (1 + freqIntensity);
            const scaleX = 1 + (bassLevel * 0.1);

            beam.style.height = `${height}px`;
            beam.style.top = `${topPosition}%`;
            beam.style.opacity = opacity;
            beam.style.boxShadow = `
                0 0 ${glowSize}px hsl(${hue}, ${saturation}%, ${lightness}%), 
                0 0 ${glowSize * 1.5}px hsl(${hue}, ${saturation}%, ${lightness}%),
                0 0 ${glowSize * 2.5}px hsla(${hue}, ${saturation}%, ${lightness}%, ${glowOpacity}),
                0 0 ${glowSize * 4}px hsla(${hue}, ${saturation}%, ${lightness}%, ${glowOpacity * 0.5})
            `;
            beam.style.background = `linear-gradient(90deg, 
                transparent 0%, 
                hsla(${hue}, ${saturation}%, ${lightness}%, 0.3) 10%,
                hsl(${hue}, ${saturation}%, ${lightness}%) 50%, 
                hsla(${hue}, ${saturation}%, ${lightness}%, 0.3) 90%,
                transparent 100%
            )`;
            beam.style.transform = `translateY(-50%) skewX(${waveSkew}deg) scaleX(${scaleX})`;
        });

        animationId = requestAnimationFrame(updateLaserVisualization);
    }

    function startVisualization() {
        if (animationId) cancelAnimationFrame(animationId);
        updateLaserVisualization();
    }

    function stopVisualization() {
        if (animationId) {
            cancelAnimationFrame(animationId);
            animationId = null;
        }
        laserBeams.forEach((beam, index) => {
            const positions = [50, 30, 70, 20, 80];
            beam.style.height = '1px';
            beam.style.top = `${positions[index]}%`;
            beam.style.opacity = '0.3';
            beam.style.boxShadow = '0 0 10px var(--color-laser), 0 0 20px var(--color-laser)';
            beam.style.background = 'linear-gradient(90deg, transparent 0%, var(--color-laser) 20%, #fff 50%, var(--color-laser) 80%, transparent 100%)';
            beam.style.transform = 'translateY(-50%)';
        });
    }

    function playIntroTrack() {
        if (introPlayed) {
            playRandomAudio();
            return;
        }

        const audio = new Audio(introTrack);
        audio.volume = 0;

        audio.addEventListener('canplaythrough', () => {
            currentAudio = audio;
            isBackgroundAudioPlaying = true;
            
            // Loop the intro track as background
            audio.loop = true;

            // Only connect to Web Audio API if not a local file
            if (!introTrack.startsWith('audio/') || introTrack.includes('http')) {
                connectAudioSource(audio);
            }

            audio.play().then(() => {
                if (analyser) startVisualization();
                gsap.to(audio, { volume: 0.5, duration: 1 });
                console.log('Playing intro track:', introTrack);
                introPlayed = true;
            }).catch(e => {
                console.log("Intro audio play blocked:", e.message);
                currentAudio = null;
                isBackgroundAudioPlaying = false;
                if (analyser) stopVisualization();
            });
        }, { once: true });

        audio.addEventListener('ended', () => {
            // Loop continues playing - no action needed
        });

        audio.addEventListener('error', (e) => {
            console.error('Intro track failed to load:', introTrack, e);
            // Try to play without visualization for local files
            audio.play().then(() => {
                audio.loop = true;
                gsap.to(audio, { volume: 0.5, duration: 1 });
                console.log('Playing intro track (no viz):', introTrack);
                introPlayed = true;
            }).catch(() => {
                playRandomAudio();
            });
        });

        audio.load();
    }

    function playRandomAudio() {
        // Stop current audio first
        if (currentAudio) {
            const oldAudio = currentAudio;
            gsap.to(oldAudio, {
                volume: 0, duration: 0.5, onComplete: () => {
                    oldAudio.pause();
                    if (currentAudio === oldAudio) {
                        currentAudio = null;
                    }
                }
            });
        }

        const randomTrack = audioPool[Math.floor(Math.random() * audioPool.length)];
        const audio = new Audio(randomTrack);
        audio.volume = 0;
        audio.crossOrigin = "anonymous";

        // Ensure audio context is initialized
        initAudioContext();

        // Store reference immediately
        currentAudio = audio;
        isBackgroundAudioPlaying = true;

        // Connect to Web Audio API for visualization BEFORE playing
        connectAudioSource(audio);

        // Start playing with fade in
        audio.play().then(() => {
            startVisualization();
            gsap.to(audio, { volume: 0.5, duration: 1 });
            console.log('Playing audio:', randomTrack.split('/').pop());
        }).catch(e => {
            console.log("Audio play blocked by browser policy:", e.message);
            currentAudio = null;
            isBackgroundAudioPlaying = false;
            stopVisualization();
        });
    }

    function stopAudio() {
        if (currentAudio) {
            const audioToStop = currentAudio;
            currentAudio = null;
            isBackgroundAudioPlaying = false;
            gsap.to(audioToStop, {
                volume: 0, duration: 0.5, onComplete: () => {
                    audioToStop.pause();
                    stopVisualization();
                }
            });
        }
    }

    // Start background audio on user interaction (enter click)
    // This fixes browser autoplay policy issues
    function startExperience() {
        const overlay = document.querySelector('.enter-overlay');
        
        // Hide overlay with animation
        overlay.classList.add('hidden');
        
        console.log('Starting experience...');
        
        // Initialize audio context first
        initAudioContext();
        
        // Small delay to let animation start, then play audio
        setTimeout(() => {
            console.log('Calling playIntroTrack...');
            playIntroTrack();
        }, 500);
    }

    // Bind enter button
    const enterBtn = document.querySelector('.enter-btn');
    if (enterBtn) {
        enterBtn.addEventListener('click', startExperience);
    }

    // Also start on any key press as fallback
    document.addEventListener('keydown', function firstInteraction(e) {
        if (e.key === 'Enter' || e.key === ' ') {
            document.removeEventListener('keydown', firstInteraction);
            if (!document.querySelector('.enter-overlay').classList.contains('hidden')) {
                startExperience();
            }
        }
    }, { once: true });

    // Dynamic Hover Logic
    const sidePanels = document.querySelectorAll('.side-panel');

    // Preload videos on page load for faster playback
    document.querySelectorAll('video').forEach(video => {
        video.load();
        console.log('Preloading video:', video.querySelector('source')?.src);
    });

    sidePanels.forEach((panel) => {
        const video = panel.querySelector('video');

        if (video) {
            // Log video loading status
            video.addEventListener('loadeddata', () => {
                console.log('Video loaded successfully:', video.querySelector('source')?.src);
            });

            video.addEventListener('error', (e) => {
                console.error('Video failed to load:', video.querySelector('source')?.src, e);
                // Show fallback message
                video.style.display = 'none';
                const fallback = document.createElement('div');
                fallback.className = 'panel-poster video-fallback';
                fallback.style.cssText = 'background: linear-gradient(135deg, #0A1F44 0%, #050814 100%); display: flex; align-items: center; justify-content: center; color: var(--color-laser); font-size: 14px;';
                fallback.textContent = 'Video unavailable';
                panel.insertBefore(fallback, video);
            });
        }

        panel.addEventListener('mouseenter', () => {
            // Stop intro and play random audio on card hover
            if (currentAudio) {
                currentAudio.pause();
                currentAudio = null;
                introPlayed = false;
            }
            isBackgroundAudioPlaying = false;
            
            gsap.to(panel, {
                flex: 1.8,
                duration: 0.6,
                ease: "expo.out"
            });

            // Play random audio on hover
            if (!isBackgroundAudioPlaying) {
                playRandomAudio();
            }

            // Play video if the panel has one
            if (video) {
                console.log('Mouse enter - playing video with sound');

                // First ensure video is visible
                gsap.to(video, {
                    filter: "grayscale(0%) contrast(1.1) brightness(1.1)",
                    scale: 1.05,
                    duration: 0.8,
                    ease: "power2.out"
                });

                // Play video with sound immediately
                video.muted = false;
                video.volume = 1;

                // Connect video to Web Audio for visualization
                connectAudioSource(video);

                const playPromise = video.play();
                if (playPromise !== undefined) {
                    playPromise.then(() => {
                        console.log('Video playing with audio');
                        startVisualization();
                    }).catch(e => {
                        console.warn("Video autoplay failed:", e.message);
                        // Fallback: play muted then try to unmute
                        video.muted = true;
                        video.play().then(() => {
                            video.muted = false;
                            startVisualization();
                        }).catch(() => {
                            console.log("Video playback completely blocked");
                        });
                    });
                }
            }
        });

        panel.addEventListener('mouseleave', () => {
            gsap.to(panel, {
                flex: 1,
                duration: 0.6,
                ease: "expo.out"
            });

            // Pause and reset video
            if (video) {
                console.log('Mouse leave - pausing video, resuming background audio');
                video.muted = true;
                video.pause();
                video.currentTime = 0;
                stopVisualization();
                gsap.to(video, {
                    filter: "grayscale(100%) contrast(0.85) brightness(0.9)",
                    scale: 1,
                    duration: 0.8,
                    ease: "power2.inOut"
                });

                // Resume background audio after leaving video panel
                setTimeout(() => {
                    if (!isBackgroundAudioPlaying) {
                        playRandomAudio();
                    }
                }, 500);
            }
        });
    });

    // Handle center panel - plays background audio on hover
    const centerPanel = document.querySelector('.center-panel');
    if (centerPanel) {
        centerPanel.addEventListener('mouseenter', () => {
            // Stop intro track first
            if (currentAudio && !isBackgroundAudioPlaying === false) {
                currentAudio.pause();
                currentAudio = null;
                introPlayed = false;
            }
            if (!isBackgroundAudioPlaying) {
                playRandomAudio();
            }
        });
        centerPanel.addEventListener('mouseleave', () => {
            // Don't stop on center panel leave - audio continues
        });
    }

    // Content Switching Logic (Faster fades)
    const works = {
        0: { title: "Featured Work", subtitle: "Explore some of Miscio featured work" },
        1: { title: "Echoes of a Neon Horizon", subtitle: "Original Motion Picture Soundtrack" },
        2: { title: "The Gilded Crown", subtitle: "Broadway Musical & Classic Animation" },
        3: { title: "Sands of the Eternal Sun", subtitle: "Academy Award Winning Score" },
        4: { title: "The Cathedral of Echoes", subtitle: "Original Film Score" },
        5: { title: "Whispers Beneath the Tide", subtitle: "Featured Disney Classic" },
        6: { title: "Where Silence Learns to Breathe", subtitle: "Original Motion Picture Score" },
        7: { title: "Fragments of a Forgotten Tomorrow", subtitle: "Broadway Musical Production" },
        8: { title: "Dancing at the Edge of Velocity", subtitle: "Cult Classic Musical" },
        9: { title: "A Sky That Refused to Stay Still", subtitle: "Original Film Music" },
        10: { title: "Moments Borrowed From Infinity", subtitle: "Original Motion Picture Soundtrack" }
    };

    const panelsContainer = document.querySelector(".panels-container");
    const titleEl = document.querySelector(".locked-title");
    const subtitleEl = document.querySelector(".locked-subtitle");

    function updateText(index) {
        gsap.to([titleEl, subtitleEl], {
            opacity: 0,
            duration: 0.2,
            onComplete: () => {
                if (works[index]) {
                    titleEl.textContent = works[index].title;
                    subtitleEl.textContent = works[index].subtitle;
                }
                gsap.to([titleEl, subtitleEl], {
                    opacity: 1,
                    duration: 0.2
                });
            }
        });
    }

    // Initialize text
    if (titleEl && subtitleEl) {
        titleEl.textContent = works[0].title;
        subtitleEl.textContent = works[0].subtitle;
    }

    const observer = new MutationObserver(() => {
        const current = panelsContainer.getAttribute("data-hover");
        updateText(current);
    });

    if (panelsContainer) {
        observer.observe(panelsContainer, {
            attributes: true,
            attributeFilter: ["data-hover"]
        });
    }

    // Click on card - triggers animation with sound
    document.querySelectorAll('.panel').forEach(panel => {
        panel.addEventListener('click', () => {
            // If intro is playing, stop it and switch to pool
            if (introPlayed && currentAudio && currentAudio.src.includes('buongiorno.mp3')) {
                stopAudio();
            }

            // Play a sound effect or ensure audio is playing from pool
            if (!isBackgroundAudioPlaying) {
                playRandomAudio();
            }

            // Visual feedback animation
            gsap.to(panel, {
                scale: 0.98,
                duration: 0.1,
                yoyo: true,
                repeat: 1,
                ease: "power2.inOut"
            });

            // Flash effect
            gsap.to(".canvas", {
                opacity: 0.8,
                duration: 0.2,
                yoyo: true,
                repeat: 1,
                ease: "power2.inOut"
            });
        });
    });
});
