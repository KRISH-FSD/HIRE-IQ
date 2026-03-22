import React, { useEffect, useRef } from "react";
import "./ModernAudioVisualizer.css";

const ModernAudioVisualizer = ({ analyser, isLightMode }) => {
    const canvasRef = useRef(null);

    useEffect(() => {
        if (!analyser || !canvasRef.current) return;

        const canvas = canvasRef.current;
        const ctx = canvas.getContext("2d");
        let animationId;

        analyser.fftSize = 128;
        const bufferLength = analyser.frequencyBinCount;
        const dataArray = new Uint8Array(bufferLength);
        
        let smoothedEnergy = 0;

        const draw = () => {
            animationId = requestAnimationFrame(draw);
            const width = canvas.width;
            const height = canvas.height;

            // Clear with dark transparent background for glow
            ctx.clearRect(0, 0, width, height);

            analyser.getByteFrequencyData(dataArray);

            // Calculate overall energy
            let sum = 0;
            for (let i = 0; i < bufferLength; i++) {
                sum += dataArray[i];
            }
            const energy = sum / bufferLength / 255.0; // 0 to 1
            
            // Smooth the energy
            smoothedEnergy = smoothedEnergy * 0.8 + energy * 0.2;
            
            // Scale amplitude based on energy (minimum amplitude when quiet)
            const targetAmplitude = 10 + smoothedEnergy * 150; 
            
            const time = Date.now() * 0.001;
            
            ctx.lineJoin = "round";
            ctx.lineCap = "round";
            
            // Function to draw a ribbon of waves
            const drawRibbon = (numLines, baseColor, phaseOffset, yOffset, freqMultiplier) => {
                for (let j = 0; j < numLines; j++) {
                    ctx.beginPath();
                    
                    // The core line is thicker and brighter, outer lines are thinner and more transparent
                    const progress = j / (numLines - 1); // 0 to 1
                    const opacity = 1 - Math.abs(progress - 0.5) * 1.5; // fades out at edges
                    if (opacity <= 0) continue;
                    
                    ctx.strokeStyle = `rgba(${baseColor}, ${opacity * 0.8})`;
                    ctx.lineWidth = 1.5 - Math.abs(progress - 0.5);
                    
                    if (j === Math.floor(numLines/2)) { // Center line glow
                        ctx.shadowBlur = 15;
                        ctx.shadowColor = `rgba(${baseColor}, 1)`;
                    } else {
                        ctx.shadowBlur = 0;
                    }

                    const numPoints = 80; 
                    const sliceWidth = width / (numPoints - 1);
                    let curX = 0;

                    for (let i = 0; i < numPoints; i++) {
                        const xProgress = i / (numPoints - 1); // 0 to 1
                        
                        // Window function to taper the ends (parabola)
                        // Make it perfectly 0 at edges and 1 in middle
                        const taper = Math.sin(xProgress * Math.PI); 
                        
                        // Generative sine waves mimicking the image
                        // The primary wave frequency
                        const f1 = 4 * freqMultiplier;
                        const f2 = 8 * freqMultiplier;
                        
                        // Shift lines phase dynamically for 3D ribbon effect
                        const ribbonOffset = j * 0.08; 
                        
                        // Complex wave formula:
                        const wave1 = Math.sin(xProgress * f1 + time * 1.5 + phaseOffset + ribbonOffset);
                        const wave2 = Math.cos(xProgress * f2 - time * 1.0 + phaseOffset - ribbonOffset) * 0.5;
                        
                        // Additional audio reactivity element (higher freq jitter when loud)
                        const reactivity = Math.sin(i * 0.5) * smoothedEnergy * 20 * taper;

                        const combinedWave = (wave1 + wave2) * targetAmplitude * taper + reactivity;
                        
                        // Y calculation
                        const y = height / 2 + combinedWave + yOffset * taper;

                        if (i === 0) {
                            ctx.moveTo(curX, y);
                        } else {
                            ctx.lineTo(curX, y);
                        }
                        curX += sliceWidth;
                    }
                    ctx.stroke();
                }
            };

            // Colors for light/dark mode
            const cyanColor = isLightMode ? "14, 165, 233" : "0, 240, 255"; // #0ea5e9 / #00f0ff
            const pinkColor = isLightMode ? "217, 70, 239" : "255, 0, 127"; // #d946ef / #ff007f
            const purpleColor = isLightMode ? "139, 92, 246" : "138, 43, 226"; // center intertwine
            
            // Draw ribbons (number of lines, rgb string, phase time offset, Y offset, freq)
            
            // 1) Background Pink Ribbon
            drawRibbon(14, pinkColor, Math.PI, 0, 1.2);
            
            // 2) Middle Purple intertwine
            drawRibbon(10, purpleColor, Math.PI / 2, 0, 1.5);
            
            // 3) Foreground Cyan Ribbon
            drawRibbon(14, cyanColor, 0, 0, 1.0);
        };

        draw();

        return () => cancelAnimationFrame(animationId);
    }, [analyser, isLightMode]);

    return (
        <div className="modern-visualizer-wrapper">
            <div className="visualizer-center-glow"></div>
            <canvas
                ref={canvasRef}
                width={800}
                height={200}
                className="modern-visualizer-canvas"
            />
            <span className="visualizer-status">Live Listening...</span>
        </div>
    );
};

export default ModernAudioVisualizer;
