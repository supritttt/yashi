import { useCallback, useEffect, useRef, useState } from 'react';
import PhotoEditor from './photo-editor/PhotoEditor';
import SongPlayerWindow from './music/SongPlayerWindow.jsx';

const photoDimensions = [
  [1070, 1600],
  [1053, 1600],
  [1029, 1599],
  [1071, 1599],
  [1026, 1600],
  [959, 1600],
  [924, 1600],
  [1006, 1600],
  [1080, 1467],
  [1023, 1249],
  [1080, 1385],
  [1080, 1462],
  [1080, 1478],
  [1080, 1595],
  [1080, 1457],
  [1080, 1400],
  [1029, 1599],
  [1079, 1479],
];

const photos = photoDimensions.map(([width, height], index) => {
  const number = String(index + 1).padStart(2, '0');
  return {
    src: `/yashi-birthday-${number}.jpeg`,
    width,
    height,
    alt: `Yashi memory ${number}`,
    caption: `memory ${number}`,
  };
});

const FILTER_PREVIEW_IMAGE_SRC = '/filter-preview-sample.jpg';

function ResponsivePhoto({ photo, sizes, loading = 'lazy' }) {
  return (
    <picture className="responsive-photo">
      {photo.webp && (
        <source
          type="image/webp"
          srcSet={`${photo.webp}-320.webp 320w, ${photo.webp}-640.webp 640w, ${photo.webp}-full.webp ${photo.width}w`}
          sizes={sizes}
        />
      )}
      <img
        src={photo.src}
        alt={photo.alt}
        width={photo.width}
        height={photo.height}
        loading={loading}
        decoding="async"
      />
    </picture>
  );
}

const photoboothFilterSwatches = [
  'linear-gradient(135deg, #fff1d2, #f8a9c5)',
  'linear-gradient(135deg, #ffd8ed, #e98cbf)',
  'linear-gradient(135deg, #f3e7ff, #bba8ed)',
  'linear-gradient(135deg, #edf2fb, #9eaac2)',
  'linear-gradient(135deg, #f4a8cc, #8ea6d9)',
  'linear-gradient(135deg, #fff3f8, #e6daf7)',
];

function formatPhotoboothFilterName(id) {
  const knownNames = {
    rgbSplit: 'RGB Split',
    incbrightness: 'Increase Brightness',
    incbrightness2: 'Increase Brightness II',
    sat_adj: 'Saturation Adjustment',
    bluescale: 'Blue Scale',
    redgreyscale: 'Red Greyscale',
    greengreyscale: 'Green Greyscale',
    matrix2: 'Matrix 2',
    threshold75: 'Threshold 75',
    threshold125: 'Threshold 125',
    pixelate16: 'Pixelate 16',
  };
  if (knownNames[id]) return knownNames[id];
  return id
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/([a-z])(\d)/g, '$1 $2')
    .replace(/_/g, ' ')
    .replace(/\b[a-z]/g, (letter) => letter.toUpperCase());
}

function getPhotoboothFilters() {
  const bundle = typeof window === 'undefined' ? null : window.pixelsJS;
  const engine = bundle?.default || bundle;
  if (!engine || typeof engine.getFilterList !== 'function') return [];

  return engine.getFilterList()
    .map((id, index) => ({
      id,
      name: formatPhotoboothFilterName(id),
      swatch: photoboothFilterSwatches[index % photoboothFilterSwatches.length],
    }))
    .sort((first, second) => first.name.localeCompare(second.name));
}

const photoboothFilters = getPhotoboothFilters();

const photoboothFrames = [
  { id: 'bubblegum', name: 'Bubblegum pink', color: '#f6dce9', accent: '#e9a1c4', trim: '#fff7fb' },
  { id: 'lavender', name: 'Lavender haze', color: '#e9e2f5', accent: '#c4b2e1', trim: '#fbf8ff' },
  {
    id: 'chrome',
    name: 'Pixel palette silver',
    color: '#d8d6dd',
    accent: '#aaa4af',
    trim: '#f5f2f6',
    palette: ['#28212a', '#8e778f', '#b35e8f', '#ec9fc0', '#edc5d5', '#f8edea', '#c4b8db', '#9186bb', '#a8cbd7', '#72a9b5', '#c4d5a8', '#f1da9a'],
  },
];

function drawPhotoboothFrame(video, context, width, height) {
  if (!video.videoWidth || !video.videoHeight || video.readyState < 2) {
    throw new Error('The camera is not ready yet. Wait a moment and try again.');
  }

  const targetAspect = width / height;
  const sourceAspect = video.videoWidth / video.videoHeight;
  let sourceX = 0;
  let sourceY = 0;
  let sourceWidth = video.videoWidth;
  let sourceHeight = video.videoHeight;

  if (sourceAspect > targetAspect) {
    sourceWidth = video.videoHeight * targetAspect;
    sourceX = (video.videoWidth - sourceWidth) / 2;
  } else {
    sourceHeight = video.videoWidth / targetAspect;
    sourceY = (video.videoHeight - sourceHeight) / 2;
  }

  context.save();
  context.translate(width, 0);
  context.scale(-1, 1);
  context.drawImage(
    video,
    sourceX,
    sourceY,
    sourceWidth,
    sourceHeight,
    0,
    0,
    width,
    height,
  );
  context.restore();
}

function drawPhotoboothSample(image, context, width, height) {
  if (!image.naturalWidth || !image.naturalHeight) {
    throw new Error('The sample photo is not ready yet.');
  }

  const targetAspect = width / height;
  const sourceAspect = image.naturalWidth / image.naturalHeight;
  let sourceX = 0;
  let sourceY = 0;
  let sourceWidth = image.naturalWidth;
  let sourceHeight = image.naturalHeight;

  if (sourceAspect > targetAspect) {
    sourceWidth = image.naturalHeight * targetAspect;
    sourceX = (image.naturalWidth - sourceWidth) / 2;
  } else {
    sourceHeight = image.naturalWidth / targetAspect;
    sourceY = (image.naturalHeight - sourceHeight) / 2;
  }

  context.drawImage(
    image,
    sourceX,
    sourceY,
    sourceWidth,
    sourceHeight,
    0,
    0,
    width,
    height,
  );
}

function applyPhotoboothFilter(context, width, height, filterId) {
  const bundle = window.pixelsJS;
  const engine = bundle?.default || bundle;
  if (!engine || typeof engine.filterImgData !== 'function') {
    throw new Error('The photo filter library did not load. Refresh the page and try again.');
  }

  const imageData = context.getImageData(0, 0, width, height);
  const filteredImageData = engine.filterImgData(imageData, filterId);
  if (!filteredImageData?.data) {
    throw new Error(`The ${formatPhotoboothFilterName(filterId)} filter could not be applied.`);
  }
  context.putImageData(filteredImageData, 0, 0);
}

function PhotoboothFilterPreview({ filter, image }) {
  const canvasRef = useRef(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!image) return;

    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d', { willReadFrequently: true });
    if (!canvas || !context) {
      setError('This filter preview could not be prepared.');
      return;
    }

    canvas.width = 72;
    canvas.height = 54;
    try {
      drawPhotoboothSample(image, context, canvas.width, canvas.height);
      applyPhotoboothFilter(context, canvas.width, canvas.height, filter.id);
      setError('');
    } catch (previewError) {
      setError(previewError instanceof Error ? previewError.message : 'This filter preview could not be rendered.');
    }
  }, [filter.id, image]);

  return (
    <span
      className={`photobooth-filter-swatch${error ? ' has-error' : ''}`}
      style={{ background: filter.swatch }}
      title={error || `${filter.name} sample preview`}
    >
      <canvas ref={canvasRef} aria-hidden="true" />
      {error && <span className="photobooth-filter-preview-error" aria-hidden="true">!</span>}
    </span>
  );
}

function capturePhotoboothFrame(video, filterId) {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 480;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('Your browser could not prepare the photo canvas.');

  drawPhotoboothFrame(video, context, canvas.width, canvas.height);
  applyPhotoboothFilter(context, canvas.width, canvas.height, filterId);

  return canvas.toDataURL('image/jpeg', 0.9);
}

function loadPhotoboothImage(source) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('A captured photo could not be added to the strip.'));
    image.src = source;
  });
}

function drawLayeredPhotoMat(context, x, y, width, height, frame) {
  context.fillStyle = '#281d3428';
  context.fillRect(x + 5, y + 7, width, height);
  context.fillStyle = frame.trim;
  context.fillRect(x, y, width, height);
  context.fillStyle = frame.accent;
  context.fillRect(x + 6, y + 6, width - 12, height - 12);
  context.fillStyle = '#fffdfa';
  context.fillRect(x + 11, y + 11, width - 22, height - 22);
}

function drawFramePalette(context, frame, width, y) {
  if (!frame.palette) return;

  const swatchWidth = 18;
  const swatchHeight = 12;
  const gap = 3;
  const totalWidth = frame.palette.length * swatchWidth + (frame.palette.length - 1) * gap;
  const startX = (width - totalWidth) / 2;
  context.fillStyle = '#fffdfa';
  context.fillRect(startX - 5, y - 3, totalWidth + 10, swatchHeight + 6);
  frame.palette.forEach((color, index) => {
    const x = startX + index * (swatchWidth + gap);
    context.fillStyle = color;
    context.fillRect(x, y, swatchWidth, swatchHeight);
    context.strokeStyle = '#625a66';
    context.lineWidth = 1;
    context.strokeRect(x, y, swatchWidth, swatchHeight);
  });
}

async function renderPhotoboothStrip(sources, frame, filterName) {
  if (sources.length !== 4) throw new Error('A photo strip needs four photos.');

  const images = await Promise.all(sources.map(loadPhotoboothImage));
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Your browser could not prepare the photo strip.');

  const width = 720;
  const margin = 34;
  const cardWidth = width - margin * 2;
  const photoWidth = cardWidth - 56;
  const photoHeight = photoWidth * 0.75;
  const cardHeight = photoHeight + 116;
  const gap = 20;
  const headerHeight = 104;
  const footerHeight = 76;
  const height = margin + headerHeight + (cardHeight * 4) + (gap * 3) + footerHeight + margin;
  canvas.width = width;
  canvas.height = height;

  context.fillStyle = frame.color;
  context.fillRect(0, 0, width, height);
  context.strokeStyle = frame.trim;
  context.lineWidth = 8;
  context.strokeRect(15, 15, width - 30, height - 30);
  context.strokeStyle = frame.accent;
  context.lineWidth = 3;
  context.strokeRect(27, 27, width - 54, height - 54);

  context.textAlign = 'center';
  context.fillStyle = '#281d34';
  context.font = 'bold 30px Georgia, serif';
  context.fillText('Y2K PHOTOBOOTH', width / 2, margin + 36);
  context.fillStyle = '#70509b';
  context.font = '13px "Courier New", monospace';
  context.fillText(`FOUR LITTLE FRAMES · ${filterName.toUpperCase()}`, width / 2, margin + 67);

  images.forEach((image, index) => {
    const cardX = margin;
    const cardY = margin + headerHeight + index * (cardHeight + gap);
    drawLayeredPhotoMat(context, cardX, cardY, cardWidth, cardHeight, frame);
    const photoX = cardX + 28;
    const photoY = cardY + 28;
    context.fillStyle = frame.trim;
    context.fillRect(photoX - 5, photoY - 5, photoWidth + 10, photoHeight + 10);
    context.fillStyle = frame.accent;
    context.fillRect(photoX - 2, photoY - 2, photoWidth + 4, photoHeight + 4);
    context.drawImage(image, photoX, photoY, photoWidth, photoHeight);
    context.textAlign = 'left';
    context.fillStyle = '#281d34';
    context.font = 'bold 14px "Courier New", monospace';
    context.fillText(`PHOTO 0${index + 1} OF 04`, cardX + 30, cardY + cardHeight - 24);
    context.textAlign = 'right';
    context.fillStyle = '#F000D8';
    context.font = '22px Georgia, serif';
    context.fillText('♡', cardX + cardWidth - 30, cardY + cardHeight - 22);
  });

  context.textAlign = 'center';
  context.fillStyle = '#281d34';
  context.font = '14px "Courier New", monospace';
  context.fillText(`MADE WITH LOVE ♡ · ${new Date().toLocaleDateString()}`, width / 2, height - margin - 25);
  drawFramePalette(context, frame, width, height - 27);

  if (typeof canvas.toBlob !== 'function') {
    throw new Error('This browser cannot export the photo strip.');
  }

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('The photo strip could not be exported. Please try again.'));
    }, 'image/png');
  });
}

function getPhotoMatchedFrameColors(image) {
  const sampleSize = 24;
  const sampleCanvas = document.createElement('canvas');
  sampleCanvas.width = sampleSize;
  sampleCanvas.height = sampleSize;
  const sampleContext = sampleCanvas.getContext('2d', { willReadFrequently: true });
  if (!sampleContext) throw new Error('Your browser could not sample the photo colors.');

  const cropSize = Math.min(image.naturalWidth, image.naturalHeight);
  sampleContext.drawImage(
    image,
    (image.naturalWidth - cropSize) / 2,
    (image.naturalHeight - cropSize) / 2,
    cropSize,
    cropSize,
    0,
    0,
    sampleSize,
    sampleSize,
  );
  const { data } = sampleContext.getImageData(0, 0, sampleSize, sampleSize);
  const weightedColor = [0, 0, 0];
  const averageColor = [0, 0, 0];
  let totalWeight = 0;
  let pixelCount = 0;

  for (let index = 0; index < data.length; index += 4) {
    const color = [data[index], data[index + 1], data[index + 2]];
    const maximum = Math.max(...color);
    const minimum = Math.min(...color);
    const saturation = maximum - minimum;
    color.forEach((channel, channelIndex) => {
      averageColor[channelIndex] += channel;
    });
    pixelCount += 1;
    if (saturation < 20 || maximum < 40) continue;

    const weight = saturation * (0.45 + maximum / 255 * 0.55);
    color.forEach((channel, channelIndex) => {
      weightedColor[channelIndex] += channel * weight;
    });
    totalWeight += weight;
  }

  const sourceColor = totalWeight
    ? weightedColor.map((channel) => channel / totalWeight)
    : averageColor.map((channel) => channel / pixelCount);
  const tint = (amount) => `rgb(${sourceColor.map((channel) => Math.round(channel + (255 - channel) * amount)).join(', ')})`;
  return { accent: tint(0.38), soft: tint(0.88) };
}

async function renderPhotoboothPolaroid(source, filterName) {
  const image = await loadPhotoboothImage(source);
  const canvas = document.createElement('canvas');
  const width = 720;
  const height = 900;
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Your browser could not prepare the Polaroid photo.');
  const frameColors = getPhotoMatchedFrameColors(image);

  const cardX = 30;
  const cardY = 24;
  const cardWidth = width - cardX * 2;
  const cardHeight = height - cardY - 36;
  context.save();
  context.shadowColor = '#281d3430';
  context.shadowBlur = 24;
  context.shadowOffsetY = 12;
  context.fillStyle = '#fffefa';
  context.fillRect(cardX, cardY, cardWidth, cardHeight);
  context.restore();

  context.strokeStyle = frameColors.soft;
  context.lineWidth = 2;
  context.strokeRect(cardX + 1, cardY + 1, cardWidth - 2, cardHeight - 2);

  const photoSize = 584;
  const photoX = (width - photoSize) / 2;
  const photoY = 58;
  context.fillStyle = frameColors.soft;
  context.fillRect(photoX - 7, photoY - 7, photoSize + 14, photoSize + 14);
  context.strokeStyle = frameColors.accent;
  context.lineWidth = 3;
  context.strokeRect(photoX - 7, photoY - 7, photoSize + 14, photoSize + 14);
  const cropSize = Math.min(image.naturalWidth, image.naturalHeight);
  context.drawImage(
    image,
    (image.naturalWidth - cropSize) / 2,
    (image.naturalHeight - cropSize) / 2,
    cropSize,
    cropSize,
    photoX,
    photoY,
    photoSize,
    photoSize,
  );

  context.textAlign = 'center';
  context.fillStyle = '#281d34';
  context.font = 'bold 22px Georgia, serif';
  context.fillText('ONE LITTLE MOMENT', width / 2, photoY + photoSize + 55);
  context.fillStyle = '#76677b';
  context.font = '13px "Courier New", monospace';
  context.fillText(`${filterName.toUpperCase()} · ${new Date().toLocaleDateString()}`, width / 2, photoY + photoSize + 84);
  context.fillStyle = frameColors.accent;
  context.font = '30px Georgia, serif';
  context.fillText('♡', width / 2, photoY + photoSize + 126);

  if (typeof canvas.toBlob !== 'function') {
    throw new Error('This browser cannot export the Polaroid photo.');
  }
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('The Polaroid photo could not be exported. Please try again.'));
    }, 'image/png');
  });
}

function getPhotoboothCameraError(error) {
  const errorName = error instanceof Error ? error.name : '';
  if (errorName === 'NotAllowedError' || errorName === 'PermissionDeniedError') {
    return 'Camera permission was denied. Allow camera access in your browser settings, then try again.';
  }
  if (errorName === 'NotFoundError' || errorName === 'DevicesNotFoundError') {
    return 'No camera was found on this device.';
  }
  if (errorName === 'NotReadableError' || errorName === 'TrackStartError') {
    return 'The camera is already being used by another app. Close it and try again.';
  }
  if (errorName === 'SecurityError') {
    return 'Camera access is blocked by this browser or page security settings.';
  }
  return 'The camera could not start. Check your camera connection and browser permissions.';
}

function PhotoBooth() {
  const videoRef = useRef(null);
  const previewCanvasRef = useRef(null);
  const streamRef = useRef(null);
  const cameraRequestId = useRef(0);
  const captureSequence = useRef(0);
  const [selectedFilterId, setSelectedFilterId] = useState(() => (
    photoboothFilters.some((filter) => filter.id === 'vintage')
      ? 'vintage'
      : photoboothFilters[0]?.id || ''
  ));
  const [filterSearch, setFilterSearch] = useState('');
  const [selectedFrame, setSelectedFrame] = useState(photoboothFrames[0]);
  const [captureMode, setCaptureMode] = useState('strip');
  const [cameraOn, setCameraOn] = useState(false);
  const [cameraLoading, setCameraLoading] = useState(false);
  const [sampleImage, setSampleImage] = useState(null);
  const [sampleImageError, setSampleImageError] = useState('');
  const [isCapturing, setIsCapturing] = useState(false);
  const [countdown, setCountdown] = useState(null);
  const [shotNumber, setShotNumber] = useState(0);
  const [shotImages, setShotImages] = useState([]);
  const [resultUrl, setResultUrl] = useState('');
  const [resultMode, setResultMode] = useState('strip');
  const [status, setStatus] = useState('Your camera stays off until you choose to turn it on.');
  const [cameraError, setCameraError] = useState(() => (
    photoboothFilters.length ? '' : 'The Pixels.js filters did not load. Refresh the page and try again.'
  ));
  const selectedFilter = photoboothFilters.find((filter) => filter.id === selectedFilterId) || null;
  const normalizedFilterSearch = filterSearch.trim().toLowerCase();
  const visibleFilters = photoboothFilters.filter((filter) => (
    filter.name.toLowerCase().includes(normalizedFilterSearch)
    || filter.id.toLowerCase().includes(normalizedFilterSearch)
  ));
  const shotRailMode = resultUrl && !isCapturing ? resultMode : captureMode;
  const shotRailCount = shotRailMode === 'polaroid' ? 1 : 4;

  const releaseCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
  }, []);

  useEffect(() => () => {
    cameraRequestId.current += 1;
    captureSequence.current += 1;
    releaseCamera();
  }, [releaseCamera]);

  useEffect(() => {
    const section = document.querySelector('.photobooth-section');
    if (!section || typeof IntersectionObserver === 'undefined') return undefined;

    const observer = new IntersectionObserver(([entry]) => {
      document.documentElement.classList.toggle('photobooth-visible', entry.isIntersecting);
    });
    observer.observe(section);

    return () => {
      observer.disconnect();
      document.documentElement.classList.remove('photobooth-visible');
    };
  }, []);

  useEffect(() => {
    if (!resultUrl) return undefined;
    return () => URL.revokeObjectURL(resultUrl);
  }, [resultUrl]);

  useEffect(() => {
    let active = true;
    const image = new Image();
    image.onload = () => {
      if (active) setSampleImage(image);
    };
    image.onerror = () => {
      if (active) setSampleImageError('The sample photo could not be loaded.');
    };
    image.src = FILTER_PREVIEW_IMAGE_SRC;

    return () => {
      active = false;
      image.onload = null;
      image.onerror = null;
    };
  }, []);

  useEffect(() => {
    if (!cameraOn) return undefined;

    const video = videoRef.current;
    const canvas = previewCanvasRef.current;
    const context = canvas?.getContext('2d', { willReadFrequently: true });
    if (!video || !canvas || !context || !selectedFilter) {
      setCameraError('The filtered camera preview is unavailable. Please try again.');
      setStatus('Camera is off.');
      releaseCamera();
      setCameraOn(false);
      return undefined;
    }

    canvas.width = 320;
    canvas.height = 240;
    let active = true;
    let animationFrameId;
    let lastRenderTime = 0;
    const renderPreview = (time) => {
      if (!active) return;

      if (time - lastRenderTime >= 30) {
        lastRenderTime = time;
        try {
          if (video.readyState >= 2 && video.videoWidth > 0) {
            drawPhotoboothFrame(video, context, canvas.width, canvas.height);
            applyPhotoboothFilter(context, canvas.width, canvas.height, selectedFilter.id);
          }
        } catch (error) {
          active = false;
          setCameraError(error instanceof Error ? error.message : 'The selected filter could not be applied.');
          setStatus('Camera is off because the filter preview could not be completed.');
          releaseCamera();
          setCameraOn(false);
          return;
        }
      }

      animationFrameId = window.requestAnimationFrame(renderPreview);
    };

    animationFrameId = window.requestAnimationFrame(renderPreview);
    return () => {
      active = false;
      window.cancelAnimationFrame(animationFrameId);
    };
  }, [cameraOn, selectedFilter, releaseCamera]);

  const startCamera = async () => {
    if (!selectedFilter) {
      setCameraError('The Pixels.js filters are unavailable. Refresh the page and try again.');
      return;
    }
    if (!window.isSecureContext) {
      setCameraError('Camera access requires a secure page (HTTPS or localhost).');
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('This browser does not support camera access.');
      return;
    }

    const requestId = cameraRequestId.current + 1;
    cameraRequestId.current = requestId;
    setCameraLoading(true);
    setCameraError('');
    setStatus('Waiting for camera permission…');

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'user' },
          width: { ideal: 1280 },
          height: { ideal: 960 },
        },
        audio: false,
      });

      if (requestId !== cameraRequestId.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }

      const video = videoRef.current;
      if (!video) {
        stream.getTracks().forEach((track) => track.stop());
        throw new Error('The camera preview is unavailable. Please try again.');
      }

      streamRef.current = stream;
      video.srcObject = stream;
      await video.play();

      if (requestId !== cameraRequestId.current) {
        releaseCamera();
        return;
      }

      setCameraOn(true);
      setStatus(`Camera ready. Choose a filter and take your ${captureMode === 'polaroid' ? 'single Polaroid' : 'four-shot strip'}.`);
    } catch (error) {
      if (requestId !== cameraRequestId.current) return;
      releaseCamera();
      setCameraOn(false);
      setCameraError(error instanceof Error && error.message.startsWith('The camera preview')
        ? error.message
        : getPhotoboothCameraError(error));
      setStatus('Camera is off.');
    } finally {
      if (requestId === cameraRequestId.current) setCameraLoading(false);
    }
  };

  const stopCamera = () => {
    cameraRequestId.current += 1;
    captureSequence.current += 1;
    releaseCamera();
    setCameraOn(false);
    setCameraLoading(false);
    setIsCapturing(false);
    setCountdown(null);
    setStatus('Camera is off. Your last keepsake is still here.');
  };

  const cancelCapture = () => {
    captureSequence.current += 1;
    setIsCapturing(false);
    setCountdown(null);
    setStatus('Capture cancelled. Your camera is still on.');
  };

  const capturePhoto = async () => {
    const video = videoRef.current;
    if (!selectedFilter) {
      setCameraError('The photo filter library did not load. Refresh the page and try again.');
      return;
    }
    if (!streamRef.current || !video) {
      setCameraError('Turn on the camera before taking a photo.');
      return;
    }

    const sequence = captureSequence.current + 1;
    captureSequence.current = sequence;
    const mode = captureMode;
    const shotCount = mode === 'polaroid' ? 1 : 4;
    const filter = selectedFilter;
    const frame = selectedFrame;
    const capturedPhotos = [];
    setCameraError('');
    setShotImages([]);
    setResultUrl('');
    setShotNumber(0);
    setIsCapturing(true);

    try {
      for (let photoIndex = 0; photoIndex < shotCount; photoIndex += 1) {
        for (let seconds = 3; seconds > 0; seconds -= 1) {
          if (sequence !== captureSequence.current) return;
          setShotNumber(photoIndex + 1);
          setCountdown(seconds);
          setStatus(`${mode === 'polaroid' ? 'Polaroid' : `Photo ${photoIndex + 1} of ${shotCount}`} — smile in ${seconds}…`);
          await new Promise((resolve) => window.setTimeout(resolve, 1000));
        }

        if (sequence !== captureSequence.current) return;
        capturedPhotos.push(capturePhotoboothFrame(video, filter.id));
        setShotImages([...capturedPhotos]);
        setCountdown(null);
      }

      const output = mode === 'polaroid'
        ? await renderPhotoboothPolaroid(capturedPhotos[0], filter.name)
        : await renderPhotoboothStrip(capturedPhotos, frame, filter.name);
      const nextResultUrl = URL.createObjectURL(output);
      if (sequence !== captureSequence.current) {
        URL.revokeObjectURL(nextResultUrl);
        return;
      }

      setResultMode(mode);
      setResultUrl(nextResultUrl);
      setStatus(mode === 'polaroid'
        ? 'Your Polaroid is ready to download. The camera has been turned off.'
        : 'Your strip is ready to download. The camera has been turned off.');
    } catch (error) {
      if (sequence === captureSequence.current) {
        setCameraError(error instanceof Error ? error.message : 'Your photo could not be made. Please try again.');
        setStatus('The photo could not be completed.');
      }
    } finally {
      if (sequence === captureSequence.current) {
        setIsCapturing(false);
        setCountdown(null);
        releaseCamera();
        setCameraOn(false);
      }
    }
  };

  return (
    <section className="photobooth-section section-wrap" aria-labelledby="photobooth-title">
      <div className="photobooth-card">
        <header className="photobooth-heading">
          <p className="eyebrow">FLASHES, FEELINGS & FILM GRAIN</p>
          <h2 id="photobooth-title">Your little Y2K photobooth</h2>
          <p>Pick a filter and keep one Polaroid or four little memories in a strip.</p>
        </header>

        <div className="photobooth-layout">
          <div className="photobooth-camera-column">
            <div className={`photobooth-preview${countdown !== null ? ' is-counting' : ''}`}>
              <video
                ref={videoRef}
                className="photobooth-video-source"
                autoPlay
                muted
                playsInline
                aria-hidden="true"
              />
              <div className="photobooth-placeholder">
                <div className="photobooth-camera-art">
                  <img className="photobooth-camera-image" src="/photobooth-camera.png" alt="" />
                  {cameraOn ? (
                    <canvas
                      ref={previewCanvasRef}
                      className="photobooth-camera-screen-preview"
                      role="img"
                      aria-label={`Live camera preview with ${selectedFilter?.name || 'selected'} filter`}
                    />
                  ) : (
                    <button
                      className="photobooth-camera-screen-button"
                      type="button"
                      aria-label={cameraLoading ? 'Camera is starting' : 'Turn on camera from the camera screen'}
                      disabled={cameraLoading}
                      onClick={startCamera}
                    />
                  )}
                  <button
                    className="photobooth-camera-shutter-button"
                    type="button"
                    aria-label={cameraLoading
                      ? 'Camera is starting'
                      : cameraOn
                        ? isCapturing
                          ? 'Photo capture in progress'
                          : `Take ${captureMode === 'polaroid' ? 'a Polaroid' : 'a four-photo strip'} with the camera button`
                        : 'Turn on camera using the FUNC/SET button'}
                    disabled={cameraLoading || isCapturing || !selectedFilter}
                    onClick={cameraOn ? capturePhoto : startCamera}
                  />
                </div>
              </div>
              {cameraOn && <span className="photobooth-live"><i /> LIVE PREVIEW</span>}
              {countdown !== null && (
                <div className="photobooth-countdown" role="status" aria-live="assertive">
                  <strong>{countdown}</strong>
                  <span>PHOTO {shotNumber} / {captureMode === 'polaroid' ? 1 : 4}</span>
                </div>
              )}
            </div>

            <div
              className={`photobooth-shot-rail${shotRailMode === 'polaroid' ? ' is-single' : ''}`}
              aria-label={shotRailMode === 'polaroid' ? 'Single Polaroid preview' : 'Photo strip progress'}
            >
              {Array.from({ length: shotRailCount }, (_, index) => (
                <div className={`photobooth-shot${shotImages[index] ? ' is-captured' : ''}`} key={index}>
                  {shotImages[index] ? (
                    <img src={shotImages[index]} alt={shotRailMode === 'polaroid' ? 'Captured Polaroid photo' : `Captured photo ${index + 1}`} />
                  ) : (
                    <span>0{index + 1}</span>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="photobooth-controls">
            <fieldset className="photobooth-options">
              <legend>Choose your filter</legend>
              <label className="photobooth-filter-search">
                <span className="sr-only">Search Pixels.js filters</span>
                <input
                  type="search"
                  value={filterSearch}
                  placeholder={`Search ${photoboothFilters.length} filters…`}
                  disabled={isCapturing || photoboothFilters.length === 0}
                  onChange={(event) => setFilterSearch(event.target.value)}
                />
              </label>
              <div
                className="photobooth-filter-list"
                role="group"
                aria-label="Available Pixels.js filters"
                onPointerDown={(event) => event.stopPropagation()}
              >
                {visibleFilters.map((filter) => (
                  <button
                    className={`photobooth-filter${selectedFilterId === filter.id ? ' is-selected' : ''}`}
                    type="button"
                    key={filter.id}
                    aria-pressed={selectedFilterId === filter.id}
                    disabled={isCapturing}
                    onClick={() => setSelectedFilterId(filter.id)}
                  >
                    <PhotoboothFilterPreview filter={filter} image={sampleImage} />
                    <span>{filter.name}</span>
                  </button>
                ))}
                {visibleFilters.length === 0 && (
                  <p className="photobooth-filter-empty">
                    {photoboothFilters.length ? 'No filters match your search.' : 'Filters are unavailable.'}
                  </p>
                )}
              </div>
              <p className="photobooth-filter-count">
                {visibleFilters.length} of {photoboothFilters.length} filters · powered by Pixels.js
              </p>
              {sampleImageError && <p className="photobooth-sample-error" role="alert">{sampleImageError}</p>}
              <p className="photobooth-sample-credit">
                Sample photo by{' '}
                <a href="https://unsplash.com/photos/LyeduBb2Auk" target="_blank" rel="noreferrer">
                  Roksolana Zasiadko / Unsplash
                </a>
              </p>
            </fieldset>

            <fieldset className="photobooth-options">
              <legend>Choose your photo format</legend>
              <div className="photobooth-mode-list">
                <button
                  className={`photobooth-mode-choice${captureMode === 'polaroid' ? ' is-selected' : ''}`}
                  type="button"
                  aria-pressed={captureMode === 'polaroid'}
                  disabled={isCapturing}
                  onClick={() => setCaptureMode('polaroid')}
                >
                  <span className="photobooth-mode-icon" aria-hidden="true">▣</span>
                  <span><strong>single Polaroid</strong><small>one framed photo</small></span>
                </button>
                <button
                  className={`photobooth-mode-choice${captureMode === 'strip' ? ' is-selected' : ''}`}
                  type="button"
                  aria-pressed={captureMode === 'strip'}
                  disabled={isCapturing}
                  onClick={() => setCaptureMode('strip')}
                >
                  <span className="photobooth-mode-icon" aria-hidden="true">▤</span>
                  <span><strong>four-photo strip</strong><small>four timed shots</small></span>
                </button>
              </div>
            </fieldset>

            {captureMode === 'polaroid' ? (
              <p className="photobooth-polaroid-note">
                ✦ Classic square Polaroid · frame colors matched to your photo
              </p>
            ) : (
              <fieldset className="photobooth-options">
                <legend>Pick a strip frame</legend>
                <div className="photobooth-frame-list">
                  {photoboothFrames.map((frame) => (
                    <button
                      className={`photobooth-frame-choice${selectedFrame.id === frame.id ? ' is-selected' : ''}`}
                      type="button"
                      key={frame.id}
                      aria-label={frame.name}
                      aria-pressed={selectedFrame.id === frame.id}
                      disabled={isCapturing}
                      onClick={() => setSelectedFrame(frame)}
                    >
                      <span
                        className={`photobooth-frame-preview photobooth-frame-preview--${frame.id}`}
                        style={{
                          '--frame-color': frame.color,
                          '--frame-accent': frame.accent,
                          '--frame-trim': frame.trim,
                        }}
                        aria-hidden="true"
                      />
                      <span>{frame.name}</span>
                    </button>
                  ))}
                </div>
              </fieldset>
            )}

            <p className="photobooth-status" role="status" aria-live="polite">{status}</p>
            {cameraError && <p className="photobooth-error" role="alert">{cameraError}</p>}

            <div className="photobooth-actions">
              {cameraOn ? (
                <>
                  <button className="button button-pink" type="button" onClick={capturePhoto} disabled={isCapturing}>
                    {isCapturing
                      ? captureMode === 'polaroid' ? 'taking your Polaroid…' : `taking photo ${shotNumber || 1} of 4…`
                      : captureMode === 'polaroid' ? 'take a single Polaroid' : 'take a 4-photo strip'}
                  </button>
                  {isCapturing ? (
                    <button className="photobooth-text-button" type="button" onClick={cancelCapture}>cancel capture</button>
                  ) : (
                    <button className="photobooth-text-button" type="button" onClick={stopCamera}>turn off camera</button>
                  )}
                </>
              ) : (
                <button className="button button-pink" type="button" onClick={startCamera} disabled={cameraLoading || !selectedFilter}>
                  {cameraLoading ? 'waiting for camera…' : 'turn on camera'}
                </button>
              )}
            </div>

            <p className="photobooth-privacy">
            The camera only starts when you choose. Photos stay on this device; nothing is uploaded. Filters by{' '}
              <a href="https://github.com/silvia-odwyer/pixels.js" target="_blank" rel="noreferrer">Pixels.js</a>
              {' · '}
              <a href="/vendor/pixelsjs-LICENSE.txt" target="_blank" rel="noreferrer">Apache 2.0 license</a>.
            </p>
          </div>
        </div>

        <PhotoEditor />

        {resultUrl && (
          <div className={`photobooth-result${resultMode === 'polaroid' ? ' is-polaroid' : ''}`}>
            <div>
              <p className="eyebrow">YOUR LITTLE KEEPSAKE</p>
              <h3>{resultMode === 'polaroid' ? 'One little moment, saved forever.' : 'The cutest four seconds (well, twelve).'}</h3>
              <a
                className="button button-dark"
                href={resultUrl}
                download={resultMode === 'polaroid' ? 'yashi-y2k-polaroid.png' : 'yashi-y2k-photo-strip.png'}
                aria-label={resultMode === 'polaroid' ? 'Save your PNG Polaroid photo to this device' : 'Save your PNG photo strip to this device'}
              >
                save {resultMode === 'polaroid' ? 'Polaroid' : 'strip'} to your device <span>↓</span>
              </a>
              <p className="photobooth-save-note">Downloads as a PNG when you tap. Your photo stays on this device.</p>
            </div>
            <img
              className="photobooth-strip-image"
              src={resultUrl}
              alt={resultMode === 'polaroid' ? 'Your single Y2K Polaroid photo' : 'Your four-frame Y2K Polaroid photo strip'}
            />
          </div>
        )}
      </div>
    </section>
  );
}

const birthdayConfettiColors = ['#F000D8', '#35006F', '#FFFFFF'];
const birthdayConfettiPieces = Array.from({ length: 36 }, (_, index) => index);
const sitePages = ['home', 'scrapbook', 'playroom', 'birthday'];
const pageLabels = {
  home: 'home',
  scrapbook: 'scrapbook',
  playroom: 'playroom',
  birthday: 'birthday',
};
const desktopPageApps = [
  { id: 'home', label: 'YASHI.exe', page: 'home' },
  { id: 'scrapbook', label: 'Scrapbook', page: 'scrapbook' },
  { id: 'playroom', label: 'Playroom', page: 'playroom' },
  { id: 'birthday', label: 'Birthday', page: 'birthday' },
];
const desktopWallpaperOptions = [
  { id: 'purple', legacyId: 'teal', label: 'Royal purple', swatch: 'linear-gradient(135deg, #35006F, #4B008B 58%, #F000D8)' },
  { id: 'magenta', legacyId: 'bubblegum', label: 'Magenta glow', swatch: 'linear-gradient(135deg, #35006F, #F000D8 58%, #4B008B)' },
  { id: 'night', legacyId: 'midnight', label: 'Violet night', swatch: 'linear-gradient(135deg, #24004A, #35006F 58%, #4B008B)' },
  { id: 'white', legacyId: 'chrome', label: 'Purple on white', swatch: 'linear-gradient(135deg, #FFFFFF, #FFF0FD 50%, #F3E8FF)' },
];
const desktopIconStyleOptions = [
  { id: 'classic', label: 'Pixel classic' },
  { id: 'glossy', label: 'Glossy Y2K' },
  { id: 'neon', label: 'Neon glow' },
];
const desktopIconSizeOptions = [
  { id: 'small', label: 'Small' },
  { id: 'normal', label: 'Standard' },
  { id: 'large', label: 'Big icons' },
];
const desktopStickerOptions = ['✦', '♡', '🦋', '🌸', '🪩', '⭐', '🎀', '🍒'];
const desktopCustomizationStorageKey = 'yashi-desktop-customization-v1';
const MAX_DESKTOP_STICKERS = 12;
const desktopUtilityApps = [
  { id: 'computer', label: 'My Computer', title: 'My Computer' },
  { id: 'mixtape', label: 'Song Player', title: 'YASHI Song Player' },
  { id: 'readme', label: 'Read Me', title: 'A little note.txt' },
  { id: 'personalize', label: 'Personalize', title: 'Personalize Desktop' },
];
const desktopIconApps = [...desktopPageApps, ...desktopUtilityApps];

function getDefaultDesktopIconPositions() {
  const isCompact = typeof window !== 'undefined' && window.innerWidth <= 760;
  return Object.fromEntries(desktopIconApps.map((app, index) => [
    app.id,
    isCompact
      ? { x: 4, y: 8 + index * 62 }
      : { x: 10, y: 18 + index * 75 },
  ]));
}

function getDefaultDesktopCustomization() {
  return {
    wallpaper: 'purple',
    iconStyle: 'classic',
    iconSize: 'normal',
    iconPositions: getDefaultDesktopIconPositions(),
    stickers: [],
    warning: '',
  };
}

function loadDesktopCustomization() {
  const defaults = getDefaultDesktopCustomization();
  if (typeof window === 'undefined') return defaults;

  try {
    const sharedLayout = new URLSearchParams(window.location.search).get('desktop');
    const savedLayout = sharedLayout || window.localStorage.getItem(desktopCustomizationStorageKey);
    if (!savedLayout) return defaults;

    const parsedLayout = JSON.parse(savedLayout);
    if (!parsedLayout || typeof parsedLayout !== 'object' || Array.isArray(parsedLayout)) {
      throw new Error('Desktop settings are invalid.');
    }

    const compact = window.innerWidth <= 760;
    const iconWidth = compact ? 68 : 88;
    const iconHeight = compact ? 60 : 68;
    const maxX = compact ? 4 : Math.max(0, window.innerWidth - iconWidth);
    const maxY = Math.max(0, window.innerHeight - 46 - iconHeight);
    const positions = { ...defaults.iconPositions };
    if (parsedLayout.iconPositions && typeof parsedLayout.iconPositions === 'object') {
      desktopIconApps.forEach((app) => {
        const position = parsedLayout.iconPositions[app.id];
        if (Number.isFinite(position?.x) && Number.isFinite(position?.y)) {
          positions[app.id] = {
            x: Math.max(0, Math.min(position.x, maxX)),
            y: Math.max(0, Math.min(position.y, maxY)),
          };
        }
      });
    }

    const allowedStickers = new Set(desktopStickerOptions);
    const stickers = Array.isArray(parsedLayout.stickers)
      ? parsedLayout.stickers
        .filter((sticker) => (
          sticker
          && typeof sticker.id === 'string'
          && allowedStickers.has(sticker.emoji)
          && Number.isFinite(sticker.x)
          && Number.isFinite(sticker.y)
        ))
        .slice(0, MAX_DESKTOP_STICKERS)
        .map((sticker) => ({
          id: sticker.id.slice(0, 80),
          emoji: sticker.emoji,
          x: Math.max(0, Math.min(sticker.x, Math.max(0, window.innerWidth - 48))),
          y: Math.max(0, Math.min(sticker.y, Math.max(0, window.innerHeight - 94))),
        }))
      : [];

    return {
      wallpaper: desktopWallpaperOptions.find((option) => (
        option.id === parsedLayout.wallpaper || option.legacyId === parsedLayout.wallpaper
      ))?.id ?? defaults.wallpaper,
      iconStyle: desktopIconStyleOptions.some((option) => option.id === parsedLayout.iconStyle)
        ? parsedLayout.iconStyle
        : defaults.iconStyle,
      iconSize: desktopIconSizeOptions.some((option) => option.id === parsedLayout.iconSize)
        ? parsedLayout.iconSize
        : defaults.iconSize,
      iconPositions: positions,
      stickers,
      warning: '',
    };
  } catch {
    return {
      ...defaults,
      warning: 'The saved desktop layout could not be read; using the classic setup.',
    };
  }
}

const desktopPixelArt = {
  start: (
    <g>
      <path d="M3 4h12v10H3z" fill="#F000D8" />
      <path d="M17 4h12v10H17z" fill="#FFFFFF" />
      <path d="M3 16h12v12H3z" fill="#FFFFFF" />
      <path d="M17 16h12v12H17z" fill="#F000D8" />
      <path d="M2 3h28v26H2z" fill="none" stroke="#222" strokeWidth="2" />
    </g>
  ),
  home: (
    <g>
      <path d="M10 2h12v2h4v4h3v14h-3v4h-4v2H10v-2H6v-4H3V8h3V4h4z" fill="#35006F" />
      <path d="M10 5h12v2h3v4h-4V9H9v2H6V7h4z" fill="#FFFFFF" />
      <path d="M8 13h16v2H8zM7 17h18v2H7zM10 21h12v2H10z" fill="#F000D8" />
      <path d="M14 13h4v8h-4z" fill="#FFFFFF" />
      <path d="M13 15h6v4h-6z" fill="#35006F" />
      <path d="M5 10h4v3H5zM23 18h4v3h-4z" fill="#F000D8" />
    </g>
  ),
  scrapbook: (
    <g>
      <path d="M4 4h22v24H4z" fill="#35006F" />
      <path d="M7 6h17v18H7z" fill="#FFFFFF" />
      <path d="M5 6h3v18H5z" fill="#F000D8" />
      <path d="M10 9h11v8H10z" fill="#F000D8" />
      <path d="M10 18h11v2H10zM10 22h8v2h-8z" fill="#35006F" />
      <path d="M12 12h3v3h-3zM16 10h3v3h-3z" fill="#35006F" />
      <path d="M9 4h3v2H9zM15 4h3v2h-3zM21 4h3v2h-3z" fill="#35006F" />
    </g>
  ),
  playroom: (
    <g>
      <path d="M3 11h5l3-4h10l3 4h5v15H3z" fill="#35006F" />
      <path d="M5 13h22v10H5z" fill="#FFFFFF" />
      <path d="M11 8h9l2 3H9z" fill="#F000D8" />
      <path d="M11 15h10v8H11z" fill="#35006F" />
      <path d="M13 17h6v4h-6z" fill="#F000D8" />
      <path d="M3 12h3v3H3zM26 12h2v3h-2zM7 25h18v2H7z" fill="#F000D8" />
      <path d="M5 9h3v2H5z" fill="#fff" />
    </g>
  ),
  birthday: (
    <g>
      <path d="M4 13h24v15H4z" fill="#35006F" />
      <path d="M6 15h20v11H6z" fill="#F000D8" />
      <path d="M14 14h4v12h-4z" fill="#FFFFFF" />
      <path d="M3 10h26v5H3z" fill="#35006F" />
      <path d="M5 11h22v2H5z" fill="#FFFFFF" />
      <path d="M14 5h4v6h-4z" fill="#F000D8" />
      <path d="M14 7h-5V4h3V2h3v3h2V2h3v2h3v3h-6v3h-3z" fill="#35006F" />
      <path d="M11 5h3v3h-3zM18 5h3v3h-3z" fill="#F000D8" />
    </g>
  ),
  computer: (
    <g>
      <path d="M2 4h28v19H2z" fill="#35006F" />
      <path d="M5 7h22v13H5z" fill="#FFFFFF" />
      <path d="M8 9h16v2H8zM8 12h10v2H8z" fill="#35006F" />
      <path d="M13 23h6v4h-6zM9 27h14v2H9z" fill="#35006F" />
      <path d="M6 8h3v3H6zM22 16h4v3h-4z" fill="#F000D8" />
      <path d="M5 21h22v2H5z" fill="#FFFFFF" />
    </g>
  ),
  mixtape: (
    <g>
      <path d="M3 7h26v19H3z" fill="#35006F" />
      <path d="M6 10h20v11H6z" fill="#FFFFFF" />
      <path d="M9 12h14v7H9z" fill="#35006F" />
      <path d="M11 13h4v4h-4zM17 13h4v4h-4z" fill="#F000D8" />
      <path d="M4 5h24v3H4zM6 23h20v2H6z" fill="#F000D8" />
      <path d="M8 22h3v3H8zM21 22h3v3h-3z" fill="#35006F" />
    </g>
  ),
  readme: (
    <g>
      <path d="M3 6h26v21H3z" fill="#35006F" />
      <path d="M6 9h20v15H6z" fill="#FFFFFF" />
      <path d="M6 10h20v2H6z" fill="#F000D8" />
      <path d="m6 12 10 8 10-8v4l-10 8-10-8z" fill="#35006F" />
      <path d="M4 7h24v2H4zM4 25h24v2H4z" fill="#F000D8" />
    </g>
  ),
  personalize: (
    <g>
      <path d="M4 4h24v24H4z" fill="#35006F" />
      <path d="M7 7h18v18H7z" fill="#FFFFFF" />
      <path d="M9 9h8v8H9z" fill="#F000D8" />
      <path d="M19 9h4v4h-4zM19 15h4v4h-4zM9 19h8v4H9z" fill="#35006F" />
      <path d="M11 11h4v4h-4z" fill="#FFFFFF" />
    </g>
  ),
};

function DesktopPixelIcon({ appId, className = '' }) {
  return (
    <svg
      className={`desktop-pixel-icon${className ? ` ${className}` : ''}`}
      viewBox="0 0 32 32"
      shapeRendering="crispEdges"
      aria-hidden="true"
      focusable="false"
    >
      {desktopPixelArt[appId] || desktopPixelArt.computer}
    </svg>
  );
}
const secretNames = new Set(['rohan', 'suprit']);
const jarNotes = [
  'You make ordinary days feel a little bit magical. ✨',
  'In case you forgot today: you are very, very lovely. ♡',
  'Your smile deserves its own fan club. (This is the fan club.)',
  'Somehow, the world got cuter when you showed up. ✿',
  'You deserve the same kindness you give everyone else.',
  'Friendly reminder: being you is already more than enough.',
  'You are somebody’s favorite plot twist. 💌',
  'If today is a little wobbly, you can try again tomorrow. I believe in you.',
  'Your laugh is absolutely one of my favorite sounds.',
  'Sending you one tiny pocket-sized hug. Keep it with you. ♡',
  'You have a talent for making people feel at home.',
  'Breaking news: you are still a total cutie.',
];
const dateIdeas = [
  'Sunset walk + a snack mission. The snack is non-negotiable. 🌇',
  'Pick a movie neither of you has seen and make dramatic reviews afterward. 🎬',
  'Choose a new recipe and be each other’s extremely enthusiastic sous-chefs. 🍓',
  'Build a shared playlist, then take turns explaining each song. ♫',
  'Get your favorite drinks and take a little neighborhood walk. ☕',
  'Have a cozy café date: one drink, one treat, unlimited conversation. ☕',
  'Take turns picking silly questions and see where the conversation goes. 💬',
  'Plan a no-rush picnic with snacks you already love. 🧺',
  'Explore a bookstore or market and pick a little surprise for each other. ✿',
  'Have a stay-in date: comfy clothes, favorite food, and absolutely no rush. ♡',
];
const hiddenCatNotes = {
  hero: 'Your smile deserves its own little fan club.',
  intro: 'You make ordinary days feel a little more magical.',
  music: 'Main-character energy: absolutely confirmed.',
  jar: 'You have a lovely way of making people feel at home.',
  date: 'Tiny treasure unlocked: you are very easy to adore. ♡',
};
const complimentFacts = [
  'Local sunshine levels: dangerously high.',
  'Certified cutie; the committee was unanimous.',
  'Main-character energy: 100%.',
  'Your laugh deserves its own tiny fan club.',
  'Rare little fact: the world got brighter when you showed up.',
  'Official report: you make being you look pretty wonderful.',
];
const pookieNotes = [
  'Pookie spotted a cutie exploring! That must be you. ♡',
  'Official Pookie report: you make this place extra sparkly. ✨',
  'Tiny reminder from Pookie: you are so easy to adore.',
  'Pookie is keeping a teeny-tiny secret safe. 💌',
  'Pookie says: take a breath, get comfy, and stay a while.',
  'You found Pookie! Your reward is this extremely important hug. ♡',
  'Breaking news from Pookie: you are still the main character.',
  'Pookie thinks you deserve a little treat today. Just saying. ✿',
];
const konamiCode = [
  'ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown',
  'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a',
];

function CatStickerArt({ variant = 'pink' }) {
  const headPath = 'M12 28 9 9l17 10c4-2 8-2 12 0L55 9l-3 20c6 5 7 14 3 20-5 7-13 10-23 10s-18-3-23-10c-4-6-3-15 3-21Z';
  const eyes = variant === 'wink' ? (
    <>
      <path d="M21 34q4-5 8 0" />
      <ellipse cx="42" cy="33" rx="2.2" ry="3.3" />
    </>
  ) : variant === 'sleepy' ? (
    <>
      <path d="M20 34q5 4 10 0M35 34q5 4 10 0" />
    </>
  ) : (
    <>
      <ellipse cx="25" cy="33" rx="2.2" ry="3.3" />
      <ellipse cx="42" cy="33" rx="2.2" ry="3.3" />
    </>
  );

  return (
    <svg className={`cat-sticker-art cat-sticker-art--${variant}`} viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <path className="cat-sticker-cutline" d={headPath} />
      <path className="cat-sticker-face" d={headPath} />
      <path className="cat-sticker-ear" d="m13 14 2 9 7-4zm29 5 7 4 2-9z" />
      <path className="cat-sticker-whiskers" d="m19 41 8 1m-9 4 8-1m19-3 8-1m-8 5 8 1" />
      <g className="cat-sticker-eyes">{eyes}</g>
      <circle className="cat-sticker-blush" cx="20" cy="41" r="3" />
      <circle className="cat-sticker-blush" cx="44" cy="41" r="3" />
      <path className="cat-sticker-nose" d="M29 39q3-3 6 0l-3 3z" />
      <path className="cat-sticker-mouth" d="M32 42v2m0 0q-3 4-6 0m6 0q3 4 6 0" />
      {variant === 'starry' && <path className="cat-sticker-sparkle" d="m32 22 1.5 3.5L37 27l-3.5 1.5L32 32l-1.5-3.5L27 27l3.5-1.5z" />}
    </svg>
  );
}

function HiddenCatSticker({ id, placement, variant, isFound, onFind }) {
  return (
    <button
      className={`cat-sticker cat-sticker--${placement} cat-sticker--interactive${isFound ? ' is-found' : ''}`}
      type="button"
      aria-label={isFound ? 'Hidden cat found' : 'Find a hidden cat'}
      aria-pressed={isFound}
      onClick={() => onFind(id)}
    >
      <CatStickerArt variant={variant} />
    </button>
  );
}

function pickDifferentMessage(messages, previousMessage) {
  const choices = messages.filter((message) => message !== previousMessage);
  return choices[Math.floor(Math.random() * choices.length)];
}

function PhotoWeb({ children }) {
  const gridRef = useRef(null);
  const [web, setWeb] = useState({ width: 0, height: 0, paths: [] });

  useEffect(() => {
    const grid = gridRef.current;
    if (!grid) return undefined;

    const updateWeb = () => {
      const bounds = grid.getBoundingClientRect();
      const cards = Array.from(grid.querySelectorAll('.photo-card'));
      if (!bounds.width || !cards.length) return;

      const columns = window.matchMedia('(max-width: 520px)').matches ? 2 : 3;
      const centers = cards.map((card) => {
        const cardBounds = card.getBoundingClientRect();
        return {
          x: cardBounds.left - bounds.left + cardBounds.width / 2,
          y: cardBounds.top - bounds.top + cardBounds.height / 2,
        };
      });
      const paths = [];

      centers.forEach((start, index) => {
        const column = index % columns;
        const neighbors = [
          column < columns - 1 ? index + 1 : -1,
          index + columns,
          column < columns - 1 ? index + columns + 1 : -1,
          column > 0 ? index + columns - 1 : -1,
        ].filter((neighbor) => neighbor >= 0 && neighbor < centers.length);

        neighbors.forEach((neighbor, threadIndex) => {
          const end = centers[neighbor];
          const dx = end.x - start.x;
          const dy = end.y - start.y;
          const length = Math.hypot(dx, dy) || 1;
          const curve = ((index + threadIndex) % 2 ? 1 : -1) * Math.min(20, length * 0.045);
          const midX = (start.x + end.x) / 2 - (dy / length) * curve;
          const midY = (start.y + end.y) / 2 + (dx / length) * curve;
          paths.push(`M ${start.x} ${start.y} Q ${midX} ${midY} ${end.x} ${end.y}`);
        });
      });

      setWeb({ width: bounds.width, height: bounds.height, paths });
    };

    const observer = new ResizeObserver(updateWeb);
    observer.observe(grid);
    grid.querySelectorAll('.photo-card').forEach((card) => observer.observe(card));
    window.addEventListener('resize', updateWeb);
    updateWeb();

    return () => {
      observer.disconnect();
      window.removeEventListener('resize', updateWeb);
    };
  }, []);

  return (
    <div className="photo-web-wrap">
      <svg
        className="photo-web"
        viewBox={`0 0 ${web.width} ${web.height}`}
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        {web.paths.map((path, index) => <path key={index} d={path} />)}
      </svg>
      <div className="photo-grid" ref={gridRef}>{children}</div>
    </div>
  );
}

function getBirthdayCountdown(now = new Date()) {
  const isBirthday = now.getMonth() === 11 && now.getDate() === 16;
  const birthday = new Date(now.getFullYear(), 11, 16);
  if (!isBirthday && now > birthday) birthday.setFullYear(birthday.getFullYear() + 1);

  const remaining = Math.max(0, birthday.getTime() - now.getTime());
  return {
    isBirthday,
    days: Math.floor(remaining / 86400000),
    hours: Math.floor(remaining / 3600000) % 24,
    minutes: Math.floor(remaining / 60000) % 60,
    seconds: Math.floor(remaining / 1000) % 60,
  };
}

function getCurrentPage() {
  const page = window.location.hash.slice(1);
  return sitePages.includes(page) ? page : 'home';
}

function ElementTracker() {
  const trackerRef = useRef(null);
  const [targets, setTargets] = useState([]);
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    const tracker = trackerRef.current;
    const site = tracker?.parentElement;
    if (!tracker || !site) return undefined;

    const selector = 'main h1, main h2, main .hero-photo, main .intro-card, main .photo-card, main .photobooth-camera-image, main .photobooth-camera-screen-preview, main .photobooth-filter.is-selected .photobooth-filter-swatch, main .photobooth-shot img, main .photobooth-strip-image, main button, main a[href^="#"]';
    let frame = 0;
    const refreshTargets = () => {
      frame = 0;
      const siteBounds = site.getBoundingClientRect();
      const windowBounds = site.closest('.desktop-window-content')?.getBoundingClientRect();
      const clip = {
        left: Math.max(windowBounds?.left ?? 0, 0),
        right: Math.min(windowBounds?.right ?? window.innerWidth, window.innerWidth),
        top: Math.max(windowBounds?.top ?? 0, 0),
        bottom: Math.min(windowBounds?.bottom ?? window.innerHeight, window.innerHeight),
      };
      const candidates = Array.from(site.querySelectorAll(selector)).filter((element) => {
        const isPhotoBooth = element.closest('.photobooth-section');
        if (!isPhotoBooth) return true;
        if (element.classList.contains('photobooth-camera-image') && site.querySelector('.photobooth-camera-screen-preview')) {
          return false;
        }
        return element.matches('.photobooth-camera-image, .photobooth-camera-screen-preview, .photobooth-filter-swatch, .photobooth-shot img, .photobooth-strip-image');
      });
      const nextTargets = candidates
        .filter((element) => !candidates.some((parent) => parent !== element && parent.contains(element)))
        .flatMap((element, index) => {
          const style = window.getComputedStyle(element);
          const bounds = element.getBoundingClientRect();
          if (
            style.display === 'none'
            || style.visibility !== 'visible'
            || Number(style.opacity) === 0
            || bounds.width < 18
            || bounds.height < 18
            || bounds.right <= clip.left
            || bounds.left >= clip.right
            || bounds.bottom <= clip.top
            || bounds.top >= clip.bottom
          ) return [];

          const isPhotoCard = element.classList.contains('photo-card');
          const isPhotoBooth = Boolean(element.closest('.photobooth-section'));
          const category = isPhotoBooth
            ? element.classList.contains('photobooth-filter-swatch') ? 'FILTER' : 'PHOTO'
            : isPhotoCard
              ? 'PHOTO'
              : element.classList.contains('hero-photo')
                ? 'PORTRAIT'
                : element.classList.contains('intro-card') || element.classList.contains('photobooth-card')
                  ? 'CARD'
                  : element.tagName;
          const photoNumber = element.querySelector('.photo-number')?.textContent?.split('/')[0].trim();
          return [{
            id: `${category}-${index}`,
            label: category === 'PHOTO' && photoNumber
              ? `${category} ${photoNumber}`
              : `${category} ${String(index + 1).padStart(2, '0')}`,
            x: bounds.left - siteBounds.left,
            y: bounds.top - siteBounds.top,
            width: bounds.width,
            height: bounds.height,
            isPhotoBooth,
          }];
        });

      setTargets((current) => {
        const unchanged = current.length === nextTargets.length
          && nextTargets.every((target, index) => {
            const previous = current[index];
            return previous
              && previous.id === target.id
              && Math.abs(previous.x - target.x) < 1
              && Math.abs(previous.y - target.y) < 1
              && Math.abs(previous.width - target.width) < 1
              && Math.abs(previous.height - target.height) < 1;
          });
        return unchanged ? current : nextTargets;
      });
    };
    const scheduleRefresh = () => {
      if (!frame) frame = window.requestAnimationFrame(refreshTargets);
    };

    const mutationObserver = new MutationObserver(scheduleRefresh);
    mutationObserver.observe(site, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['class', 'style'],
    });
    const resizeObserver = new ResizeObserver(scheduleRefresh);
    resizeObserver.observe(site);
    window.addEventListener('scroll', scheduleRefresh, true);
    window.addEventListener('resize', scheduleRefresh);
    site.addEventListener('pointermove', scheduleRefresh, { passive: true });
    const refreshInterval = window.setInterval(scheduleRefresh, 100);
    scheduleRefresh();

    return () => {
      mutationObserver.disconnect();
      resizeObserver.disconnect();
      window.removeEventListener('scroll', scheduleRefresh, true);
      window.removeEventListener('resize', scheduleRefresh);
      site.removeEventListener('pointermove', scheduleRefresh);
      window.clearInterval(refreshInterval);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  useEffect(() => {
    if (targets.length < 2 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return undefined;
    }

    const interval = window.setInterval(() => {
      setActiveIndex((index) => (index + 1) % targets.length);
    }, 1400);
    return () => window.clearInterval(interval);
  }, [targets.length]);

  const activeTarget = targets.length ? targets[activeIndex % targets.length] : null;
  const previousTarget = activeTarget && targets.length > 1
    ? targets[(activeIndex - 1 + targets.length) % targets.length]
    : null;
  const trailPath = previousTarget && activeTarget
    ? `M${previousTarget.x + previousTarget.width / 2} ${previousTarget.y + previousTarget.height / 2} Q${(previousTarget.x + activeTarget.x + previousTarget.width + activeTarget.width) / 2} ${(previousTarget.y + activeTarget.y + previousTarget.height + activeTarget.height) / 2 - 24} ${activeTarget.x + activeTarget.width / 2} ${activeTarget.y + activeTarget.height / 2}`
    : '';

  return (
    <svg
      ref={trackerRef}
      className={`site-element-tracker${targets.length ? ' is-visible' : ''}`}
      aria-hidden="true"
    >
      <path
        className={`site-element-tracker-trail${activeTarget?.isPhotoBooth || previousTarget?.isPhotoBooth ? ' is-photo-booth' : ''}`}
        d={trailPath}
      />
      {targets.map((target) => (
        <g
          key={target.id}
          className={`site-element-tracker-target${target.isPhotoBooth ? ' site-element-tracker-target--photo-booth' : ''}`}
          transform={`translate(${target.x} ${target.y})`}
        >
          <ellipse
            className="site-element-tracker-blob"
            cx={target.width / 2}
            cy={target.height / 2}
            rx={target.width / 2 + 11}
            ry={target.height / 2 + 9}
          />
          <rect
            className="site-element-tracker-box"
            x="-4"
            y="-4"
            width={target.width + 8}
            height={target.height + 8}
            rx="3"
          />
          <path
            className="site-element-tracker-corners"
            d={`M0 11V0H11 M${target.width - 11} 0H${target.width}V11 M0 ${target.height - 11}V${target.height}H11 M${target.width - 11} ${target.height}H${target.width}V${target.height - 11}`}
          />
          <circle
            className="site-element-tracker-dot"
            cx={target.width / 2}
            cy={target.height / 2}
            r="2.5"
          />
          <text className="site-element-tracker-label" x="0" y="-8">{target.label}</text>
        </g>
      ))}
      {activeTarget && (
        <g
          className={`site-element-tracker-target site-element-tracker-target--active${activeTarget.isPhotoBooth ? ' site-element-tracker-target--photo-booth' : ''}`}
          style={{ transform: `translate(${activeTarget.x}px, ${activeTarget.y}px)` }}
        >
          <ellipse
            className="site-element-tracker-blob"
            cx={activeTarget.width / 2}
            cy={activeTarget.height / 2}
            rx={activeTarget.width / 2 + 15}
            ry={activeTarget.height / 2 + 12}
          />
          <rect
            className="site-element-tracker-box"
            x="-6"
            y="-6"
            width={activeTarget.width + 12}
            height={activeTarget.height + 12}
            rx="4"
          />
          <path
            className="site-element-tracker-corners"
            d={`M0 13V0H13 M${activeTarget.width - 13} 0H${activeTarget.width}V13 M0 ${activeTarget.height - 13}V${activeTarget.height}H13 M${activeTarget.width - 13} ${activeTarget.height}H${activeTarget.width}V${activeTarget.height - 13}`}
          />
          <path
            className="site-element-tracker-crosshair"
            d={`M${activeTarget.width / 2 - 5} ${activeTarget.height / 2}h10m-5-5v10`}
          />
          <circle
            className="site-element-tracker-dot"
            cx={activeTarget.width / 2}
            cy={activeTarget.height / 2}
            r="3"
          />
          <text className="site-element-tracker-label" x="0" y="-10">{activeTarget.label}</text>
        </g>
      )}
    </svg>
  );
}

function App() {
  const isEmbeddedDesktopPage = new URLSearchParams(window.location.search).has('desktopPageWindow');
  const [currentPage, setCurrentPage] = useState(getCurrentPage);
  const [websiteWindow, setWebsiteWindow] = useState({
    open: isEmbeddedDesktopPage,
    minimized: false,
    maximized: false,
    closing: false,
    x: null,
    y: null,
    width: null,
    height: null,
    zIndex: 2,
  });
  const [utilityWindows, setUtilityWindows] = useState([]);
  const [activeWindowId, setActiveWindowId] = useState(isEmbeddedDesktopPage ? 'website' : null);
  const [selectedDesktopIcon, setSelectedDesktopIcon] = useState('');
  const [initialDesktopCustomization] = useState(loadDesktopCustomization);
  const [desktopWallpaper, setDesktopWallpaper] = useState(initialDesktopCustomization.wallpaper);
  const [desktopIconStyle, setDesktopIconStyle] = useState(initialDesktopCustomization.iconStyle);
  const [desktopIconSize, setDesktopIconSize] = useState(initialDesktopCustomization.iconSize);
  const [desktopIconPositions, setDesktopIconPositions] = useState(initialDesktopCustomization.iconPositions);
  const [desktopStickers, setDesktopStickers] = useState(initialDesktopCustomization.stickers);
  const [desktopCustomizationWarning, setDesktopCustomizationWarning] = useState(initialDesktopCustomization.warning);
  const [desktopShareUrl, setDesktopShareUrl] = useState('');
  const [desktopShareStatus, setDesktopShareStatus] = useState('');
  const [desktopIconDragId, setDesktopIconDragId] = useState('');
  const [desktopStickerDragId, setDesktopStickerDragId] = useState('');
  const [startMenuOpen, setStartMenuOpen] = useState(false);
  const [desktopContextMenu, setDesktopContextMenu] = useState(null);
  const [desktopClock, setDesktopClock] = useState(() => new Date());
  const [letterOpen, setLetterOpen] = useState(false);
  const [letterUnlocked, setLetterUnlocked] = useState(false);
  const [hiddenLetterOpen, setHiddenLetterOpen] = useState(false);
  const [nameGuess, setNameGuess] = useState('');
  const [nameError, setNameError] = useState('');
  const [partyMode, setPartyMode] = useState(false);
  const [easterEggMessage, setEasterEggMessage] = useState('');
  const [foundCats, setFoundCats] = useState([]);
  const [catHuntMessage, setCatHuntMessage] = useState('');
  const [complimentFact, setComplimentFact] = useState('YASHI is ridiculously easy to adore.');
  const [complimentsServed, setComplimentsServed] = useState(0);
  const [heartGameActive, setHeartGameActive] = useState(false);
  const [heartGameTimeLeft, setHeartGameTimeLeft] = useState(10);
  const [heartGameScore, setHeartGameScore] = useState(0);
  const [heartGameWon, setHeartGameWon] = useState(false);
  const [heartTargetPosition, setHeartTargetPosition] = useState(0);
  const [heartGameStatus, setHeartGameStatus] = useState('');
  const [jarNote, setJarNote] = useState('');
  const [dateIdea, setDateIdea] = useState('');
  const [pookieMessage, setPookieMessage] = useState('');
  const [mascotHappy, setMascotHappy] = useState(false);
  const [galleryRevealed, setGalleryRevealed] = useState(false);
  const [heartPops, setHeartPops] = useState([]);
  const [birthdayCountdown, setBirthdayCountdown] = useState(getBirthdayCountdown);
  const [birthdayOpen, setBirthdayOpen] = useState(false);
  const [birthdayConfettiRun, setBirthdayConfettiRun] = useState(0);
  const [floatingPositions, setFloatingPositions] = useState({ mascot: null });
  const [pageDrag, setPageDrag] = useState(null);
  const [pageIsTearing, setPageIsTearing] = useState(false);
  const suppressPageClick = useRef(false);
  const pageClickTimer = useRef(null);
  const letterDialog = useRef(null);
  const hiddenLetterDialog = useRef(null);
  const birthdayDialog = useRef(null);
  const mascotRef = useRef(null);
  const galleryRef = useRef(null);
  const deckRef = useRef(null);
  const pointerPaused = useRef(false);
  const pointerInsideMascot = useRef(false);
  const previousJarNote = useRef('');
  const previousDateIdea = useRef('');
  const previousPookieMessage = useRef('');
  const previousCompliment = useRef('');
  const visitedSections = useRef(new Set());
  const pookieTimer = useRef(null);
  const mascotHappyTimer = useRef(null);
  const mascotTapTimer = useRef(null);
  const mascotTapCount = useRef(0);
  const titleClicks = useRef(0);
  const wordmarkClicks = useRef(0);
  const hiddenLetterClicks = useRef(0);
  const easterEggTimer = useRef(null);
  const heartPopId = useRef(0);
  const keySequence = useRef([]);
  const nameInput = useRef(null);
  const desktopEnvironment = useRef(null);
  const desktopIconsElement = useRef(null);
  const desktopIconPositionsRef = useRef(desktopIconPositions);
  const desktopIconInteraction = useRef(null);
  const desktopStickerInteraction = useRef(null);
  const suppressDesktopIconClickUntil = useRef(0);
  const suppressDesktopStickerClickUntil = useRef(0);
  const pageDragOrigin = useRef(null);
  const pageDragCurrent = useRef(null);
  const pageTurnTimer = useRef(null);
  const desktopWindowInteraction = useRef(null);
  const desktopWindowZIndex = useRef(3);
  const desktopWindowCloseTimers = useRef({});

  const updateDesktopWindow = (id, changes) => {
    if (id === 'website') {
      setWebsiteWindow((current) => ({ ...current, ...changes }));
      return;
    }
    setUtilityWindows((current) => current.map((item) => (
      item.id === id ? { ...item, ...changes } : item
    )));
  };

  const focusDesktopWindow = (id) => {
    const zIndex = desktopWindowZIndex.current;
    desktopWindowZIndex.current += 1;
    updateDesktopWindow(id, { minimized: false, zIndex });
    setActiveWindowId(id);
  };

  const openWebsiteWindow = (page = 'home') => {
    window.clearTimeout(desktopWindowCloseTimers.current.website);
    setWebsiteWindow((current) => ({
      ...current,
      open: true,
      minimized: false,
      closing: false,
    }));
    setStartMenuOpen(false);
    setDesktopContextMenu(null);
    focusDesktopWindow('website');
    if (page && window.location.hash !== `#${page}`) window.location.hash = page;
  };

  const openUtilityWindow = (id) => {
    const pageApp = desktopPageApps.find((item) => `page-${item.id}` === id);
    const app = desktopUtilityApps.find((item) => item.id === id) || (pageApp && {
      id,
      label: pageApp.label,
      title: pageApp.id === 'home' ? 'YASHI.exe — home' : `${pageApp.label} — YASHI.exe`,
      iconId: pageApp.id,
      page: pageApp.page,
    });
    if (!app) return;
    window.clearTimeout(desktopWindowCloseTimers.current[id]);
    const zIndex = desktopWindowZIndex.current;
    desktopWindowZIndex.current += 1;
    setUtilityWindows((current) => {
      const existing = current.find((item) => item.id === id);
      if (existing) {
        return current.map((item) => item.id === id
          ? { ...item, open: true, minimized: false, closing: false, zIndex }
          : item);
      }
      return [...current, {
        ...app,
        open: true,
        minimized: false,
        maximized: false,
        closing: false,
        x: null,
        y: null,
        width: null,
        height: null,
        zIndex,
      }];
    });
    setActiveWindowId(id);
    setStartMenuOpen(false);
    setDesktopContextMenu(null);
  };

  const closeDesktopWindow = (id) => {
    updateDesktopWindow(id, { closing: true });
    window.clearTimeout(desktopWindowCloseTimers.current[id]);
    desktopWindowCloseTimers.current[id] = window.setTimeout(() => {
      if (id === 'website') {
        setWebsiteWindow((current) => ({ ...current, open: false, closing: false }));
      } else {
        setUtilityWindows((current) => current.filter((item) => item.id !== id));
      }
      setActiveWindowId((current) => current === id ? null : current);
    }, 170);
  };

  const minimizeDesktopWindow = (id) => {
    updateDesktopWindow(id, { minimized: true });
    setActiveWindowId((current) => current === id ? null : current);
  };

  const toggleMaximizeDesktopWindow = (id) => {
    const isMaximized = id === 'website'
      ? websiteWindow.maximized
      : utilityWindows.find((item) => item.id === id)?.maximized;
    updateDesktopWindow(id, { maximized: !isMaximized });
    focusDesktopWindow(id);
  };

  const openDesktopIcon = (id) => {
    const pageApp = desktopPageApps.find((app) => app.id === id);
    if (pageApp) {
      if (pageApp.id === 'home') {
        openWebsiteWindow(pageApp.page);
        return;
      }
      openUtilityWindow(`page-${pageApp.id}`);
      return;
    }
    setSelectedDesktopIcon(id);
    openUtilityWindow(id);
  };

  const startDesktopIconDrag = (event, id) => {
    if (event.button !== 0) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    desktopIconInteraction.current = {
      id,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      pointerOffsetX: event.clientX - bounds.left,
      pointerOffsetY: event.clientY - bounds.top,
      width: bounds.width,
      height: bounds.height,
      moved: false,
    };
    setSelectedDesktopIcon(id);
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const moveDesktopIconInteraction = (event) => {
    const interaction = desktopIconInteraction.current;
    const container = desktopIconsElement.current;
    if (!interaction || !container || interaction.pointerId !== event.pointerId) return;

    const deltaX = event.clientX - interaction.startX;
    const deltaY = event.clientY - interaction.startY;
    if (!interaction.moved && Math.hypot(deltaX, deltaY) < 5) return;
    interaction.moved = true;
    event.preventDefault();
    setDesktopIconDragId(interaction.id);

    const bounds = container.getBoundingClientRect();
    const maxX = Math.max(0, bounds.width - interaction.width);
    const maxY = Math.max(0, bounds.height - interaction.height);
    const position = {
      x: Math.max(0, Math.min(event.clientX - bounds.left - interaction.pointerOffsetX, maxX)),
      y: Math.max(0, Math.min(event.clientY - bounds.top - interaction.pointerOffsetY, maxY)),
    };
    const nextPositions = {
      ...desktopIconPositionsRef.current,
      [interaction.id]: position,
    };
    desktopIconPositionsRef.current = nextPositions;
    setDesktopIconPositions(nextPositions);
  };

  const finishDesktopIconInteraction = (event) => {
    const interaction = desktopIconInteraction.current;
    if (!interaction || interaction.pointerId !== event.pointerId) return;
    if (interaction.moved) suppressDesktopIconClickUntil.current = Date.now() + 400;
    desktopIconInteraction.current = null;
    setDesktopIconDragId('');
  };

  const startDesktopStickerDrag = (event, id) => {
    if (event.button !== 0 || !desktopIconsElement.current) return;
    event.stopPropagation();
    const bounds = event.currentTarget.getBoundingClientRect();
    desktopStickerInteraction.current = {
      id,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      pointerOffsetX: event.clientX - bounds.left,
      pointerOffsetY: event.clientY - bounds.top,
      moved: false,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const moveDesktopStickerInteraction = (event) => {
    const interaction = desktopStickerInteraction.current;
    const container = desktopIconsElement.current;
    if (!interaction || !container || interaction.pointerId !== event.pointerId) return;

    const deltaX = event.clientX - interaction.startX;
    const deltaY = event.clientY - interaction.startY;
    if (!interaction.moved && Math.hypot(deltaX, deltaY) < 5) return;
    interaction.moved = true;
    event.preventDefault();
    setDesktopStickerDragId(interaction.id);

    const bounds = container.getBoundingClientRect();
    const maxX = Math.max(0, bounds.width - 48);
    const maxY = Math.max(0, bounds.height - 48);
    setDesktopStickers((stickers) => stickers.map((sticker) => (
      sticker.id === interaction.id
        ? {
          ...sticker,
          x: Math.max(0, Math.min(event.clientX - bounds.left - interaction.pointerOffsetX, maxX)),
          y: Math.max(0, Math.min(event.clientY - bounds.top - interaction.pointerOffsetY, maxY)),
        }
        : sticker
    )));
  };

  const finishDesktopStickerInteraction = (event) => {
    const interaction = desktopStickerInteraction.current;
    if (!interaction || interaction.pointerId !== event.pointerId) return;
    if (interaction.moved) suppressDesktopStickerClickUntil.current = Date.now() + 400;
    desktopStickerInteraction.current = null;
    setDesktopStickerDragId('');
  };

  const addDesktopSticker = (emoji) => {
    if (desktopStickers.length >= MAX_DESKTOP_STICKERS) return;
    const bounds = desktopIconsElement.current?.getBoundingClientRect();
    const index = desktopStickers.length;
    const x = Math.max(0, Math.min(150 + (index % 4) * 54, (bounds?.width || window.innerWidth) - 48));
    const y = Math.max(0, Math.min(60 + Math.floor(index / 4) * 54, (bounds?.height || window.innerHeight) - 48));
    setDesktopStickers((stickers) => [
      ...stickers,
      { id: `sticker-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, emoji, x, y },
    ]);
  };

  const removeDesktopSticker = (id) => {
    setDesktopStickers((stickers) => stickers.filter((sticker) => sticker.id !== id));
  };

  const selectDesktopIcon = (event, id) => {
    if (Date.now() < suppressDesktopIconClickUntil.current) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    setSelectedDesktopIcon(id);
    if (id === 'home' || window.matchMedia('(max-width: 760px), (any-pointer: coarse)').matches) {
      openDesktopIcon(id);
    }
  };

  const activateDesktopIcon = (event, id) => {
    if (Date.now() < suppressDesktopIconClickUntil.current) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    openDesktopIcon(id);
  };

  const toggleTaskbarWindow = (id) => {
    const item = id === 'website'
      ? websiteWindow
      : utilityWindows.find((windowItem) => windowItem.id === id);
    if (!item) return;
    if (activeWindowId === id && !item.minimized) {
      minimizeDesktopWindow(id);
      return;
    }
    focusDesktopWindow(id);
  };

  const startDesktopWindowDrag = (event, id) => {
    if (event.button !== 0 || event.target.closest('button')) return;
    const windowElement = event.currentTarget.closest('.desktop-window');
    if (!windowElement) return;
    const currentWindow = id === 'website'
      ? websiteWindow
      : utilityWindows.find((item) => item.id === id);
    if (!currentWindow || currentWindow.maximized) return;

    const bounds = windowElement.getBoundingClientRect();
    desktopWindowInteraction.current = {
      mode: 'drag',
      id,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      x: bounds.left,
      y: bounds.top,
      width: bounds.width,
      height: bounds.height,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
    focusDesktopWindow(id);
  };

  const startDesktopWindowResize = (event, id) => {
    if (event.button !== 0) return;
    const windowElement = event.currentTarget.closest('.desktop-window');
    if (!windowElement) return;
    const currentWindow = id === 'website'
      ? websiteWindow
      : utilityWindows.find((item) => item.id === id);
    if (!currentWindow || currentWindow.maximized) return;

    const bounds = windowElement.getBoundingClientRect();
    desktopWindowInteraction.current = {
      mode: 'resize',
      id,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      x: bounds.left,
      y: bounds.top,
      width: bounds.width,
      height: bounds.height,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
    focusDesktopWindow(id);
  };

  const moveDesktopWindowInteraction = (event) => {
    const interaction = desktopWindowInteraction.current;
    if (!interaction || interaction.pointerId !== event.pointerId) return;
    const maxHeight = Math.max(240, window.innerHeight - 52 - interaction.y);

    if (interaction.mode === 'drag') {
      const nextX = interaction.x + event.clientX - interaction.startX;
      const nextY = interaction.y + event.clientY - interaction.startY;
      updateDesktopWindow(interaction.id, {
        x: Math.max(0, Math.min(nextX, window.innerWidth - Math.min(150, interaction.width))),
        y: Math.max(0, Math.min(nextY, window.innerHeight - 52 - 38)),
      });
      return;
    }

    const maxWidth = Math.max(320, window.innerWidth - interaction.x - 8);
    updateDesktopWindow(interaction.id, {
      width: Math.max(320, Math.min(maxWidth, interaction.width + event.clientX - interaction.startX)),
      height: Math.max(240, Math.min(maxHeight, interaction.height + event.clientY - interaction.startY)),
    });
  };

  const finishDesktopWindowInteraction = (event) => {
    if (
      desktopWindowInteraction.current
      && desktopWindowInteraction.current.pointerId === event.pointerId
    ) desktopWindowInteraction.current = null;
  };

  const showDesktopContextMenu = (event) => {
    if (event.target instanceof Element && event.target.closest('.desktop-window, .desktop-icon, .desktop-taskbar, .desktop-context-menu')) return;
    event.preventDefault();
    setStartMenuOpen(false);
    setDesktopContextMenu({
      x: Math.min(event.clientX, window.innerWidth - 210),
      y: Math.min(event.clientY, window.innerHeight - 150),
    });
  };

  const copyDesktopShareLink = async () => {
    const url = new URL(window.location.href);
    url.searchParams.delete('desktopPageWindow');
    url.searchParams.set('desktop', JSON.stringify({
      wallpaper: desktopWallpaper,
      iconStyle: desktopIconStyle,
      iconSize: desktopIconSize,
      iconPositions: desktopIconPositions,
      stickers: desktopStickers,
    }));
    const shareUrl = url.toString();
    setDesktopShareUrl(shareUrl);
    setDesktopShareStatus('');

    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard access is unavailable.');
      await navigator.clipboard.writeText(shareUrl);
      setDesktopShareStatus('Copied! Your desktop is ready to share. ♡');
    } catch {
      setDesktopShareStatus('Your share link is ready below. Select it and copy to share. ♡');
    }
  };

  const renderUtilityWindowContent = (id, appState) => {
    const pageApp = desktopPageApps.find((app) => `page-${app.id}` === id);
    if (pageApp) {
      const pageUrl = new URL(window.location.href);
      pageUrl.searchParams.set('desktopPageWindow', '1');
      pageUrl.hash = pageApp.page;
      return (
        <iframe
          className="desktop-page-window-frame"
          title={`${pageApp.label} page`}
          src={pageUrl.toString()}
          allow="camera"
          onFocus={() => focusDesktopWindow(id)}
        />
      );
    }

    if (id === 'computer') {
      return (
        <div className="desktop-utility-content">
          <p className="desktop-utility-eyebrow">YOUR LITTLE CORNER OF THE INTERNET</p>
          <h2>Pick a place to visit</h2>
          <div className="desktop-shortcut-list">
            {desktopPageApps.map((app) => (
              <button key={app.id} type="button" onClick={() => openUtilityWindow(`page-${app.id}`)}>
                <DesktopPixelIcon appId={app.id} />
                <span>{app.label}</span>
                <b aria-hidden="true">↗</b>
              </button>
            ))}
          </div>
          <p className="desktop-utility-footnote">All your favorite pages, right where you left them. ♡</p>
        </div>
      );
    }

    if (id === 'mixtape') {
      return (
        <div className="mixtape-window-app">
          <SongPlayerWindow />
          <HiddenCatSticker
            id="music"
            placement="music"
            variant="starry"
            isFound={foundCats.includes('music')}
            onFind={findHiddenCat}
          />
        </div>
      );
    }

    if (id === 'personalize') {
      return (
        <div className="desktop-utility-content desktop-personalize-content">
          <p className="desktop-utility-eyebrow">MAKE THIS LITTLE DESKTOP YOURS</p>
          <h2>Personalize your desktop</h2>
          <section className="desktop-personalize-section">
            <h3>Wallpaper</h3>
            <div className="desktop-personalize-options desktop-wallpaper-options" role="group" aria-label="Desktop wallpaper">
              {desktopWallpaperOptions.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  className={desktopWallpaper === option.id ? 'is-active' : ''}
                  aria-pressed={desktopWallpaper === option.id}
                  onClick={() => setDesktopWallpaper(option.id)}
                >
                  <span className="desktop-wallpaper-swatch" style={{ background: option.swatch }} />
                  {option.label}
                </button>
              ))}
            </div>
          </section>
          <section className="desktop-personalize-section">
            <h3>Icon look</h3>
            <div className="desktop-personalize-options" role="group" aria-label="Desktop icon style">
              {desktopIconStyleOptions.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  className={desktopIconStyle === option.id ? 'is-active' : ''}
                  aria-pressed={desktopIconStyle === option.id}
                  onClick={() => setDesktopIconStyle(option.id)}
                >{option.label}</button>
              ))}
            </div>
          </section>
          <section className="desktop-personalize-section">
            <h3>Icon size</h3>
            <div className="desktop-personalize-options" role="group" aria-label="Desktop icon size">
              {desktopIconSizeOptions.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  className={desktopIconSize === option.id ? 'is-active' : ''}
                  aria-pressed={desktopIconSize === option.id}
                  onClick={() => setDesktopIconSize(option.id)}
                >{option.label}</button>
              ))}
            </div>
          </section>
          <section className="desktop-personalize-section">
            <h3>Stickers <span>({desktopStickers.length}/{MAX_DESKTOP_STICKERS})</span></h3>
            <div className="desktop-personalize-options desktop-sticker-options" role="group" aria-label="Add a desktop sticker">
              {desktopStickerOptions.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  aria-label={`Add ${emoji} sticker`}
                  disabled={desktopStickers.length >= MAX_DESKTOP_STICKERS}
                  onClick={() => addDesktopSticker(emoji)}
                >{emoji}</button>
              ))}
            </div>
            <p className="desktop-personalize-hint">Drag stickers anywhere. Use × to remove one.</p>
          </section>
          <section className="desktop-personalize-section desktop-share-section">
            <h3>Share your setup</h3>
            <button type="button" className="button button-pink" onClick={copyDesktopShareLink}>
              Copy share link <span>↗</span>
            </button>
            {desktopShareStatus && <p className="desktop-personalize-status" role="status">{desktopShareStatus}</p>}
            {desktopShareUrl && (
              <input
                className="desktop-share-link"
                aria-label="Shareable desktop link"
                type="text"
                readOnly
                value={desktopShareUrl}
                onFocus={(event) => event.currentTarget.select()}
              />
            )}
          </section>
          {desktopCustomizationWarning && (
            <p className="desktop-personalize-status" role="status">{desktopCustomizationWarning}</p>
          )}
        </div>
      );
    }

    return (
      <div className="desktop-utility-content desktop-readme-content">
        <p className="desktop-utility-eyebrow">YASHI.EXE · VERSION 2.0</p>
        <h2>A little world, now with windows.</h2>
        <p>The Y2K colors, photos, stickers, music, and tiny surprises are still right here. This desktop is just a new way to wander around.</p>
        <p className="desktop-utility-footnote">Tap an icon once on touch screens; double-click on desktop, or open Start. Made with extra love ♡</p>
      </div>
    );
  };

  useEffect(() => {
    const updateClock = () => setDesktopClock(new Date());
    const interval = window.setInterval(updateClock, 30000);
    return () => {
      window.clearInterval(interval);
      Object.values(desktopWindowCloseTimers.current).forEach((timer) => window.clearTimeout(timer));
    };
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        window.localStorage.setItem(desktopCustomizationStorageKey, JSON.stringify({
          wallpaper: desktopWallpaper,
          iconStyle: desktopIconStyle,
          iconSize: desktopIconSize,
          iconPositions: desktopIconPositions,
          stickers: desktopStickers,
        }));
      } catch {
        setDesktopCustomizationWarning('Desktop changes could not be saved in this browser.');
      }
    }, 180);
    return () => window.clearTimeout(timer);
  }, [desktopWallpaper, desktopIconStyle, desktopIconSize, desktopIconPositions, desktopStickers]);

  useEffect(() => {
    if (!window.location.hash || !sitePages.includes(window.location.hash.slice(1))) {
      window.history.replaceState(null, '', '#home');
    }

    const syncPage = () => {
      const page = window.location.hash.slice(1);
      if (!sitePages.includes(page)) {
        window.history.replaceState(null, '', '#home');
        setCurrentPage('home');
      } else {
        setCurrentPage(page);
      }
      const websiteContent = document.querySelector('.desktop-window-content');
      if (websiteContent) websiteContent.scrollTo({ top: 0, behavior: 'smooth' });
      else window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    window.addEventListener('hashchange', syncPage);
    return () => window.removeEventListener('hashchange', syncPage);
  }, []);

  const makeMascotHappy = () => {
    setMascotHappy(true);
    window.clearTimeout(mascotHappyTimer.current);
    mascotHappyTimer.current = window.setTimeout(() => setMascotHappy(false), 1200);
  };

  const showPookieMessage = (message) => {
    const note = message || pickDifferentMessage(pookieNotes, previousPookieMessage.current);
    previousPookieMessage.current = note;
    pointerPaused.current = true;
    setPookieMessage(note);
    window.clearTimeout(pookieTimer.current);
    pookieTimer.current = window.setTimeout(() => {
      setPookieMessage('');
      pointerPaused.current = pointerInsideMascot.current;
    }, 6500);
  };

  const dismissPookieMessage = () => {
    window.clearTimeout(pookieTimer.current);
    setPookieMessage('');
    pointerPaused.current = pointerInsideMascot.current;
  };

  const handleMascotTap = () => {
    makeMascotHappy();
    mascotTapCount.current += 1;
    window.clearTimeout(mascotTapTimer.current);

    if (mascotTapCount.current >= 5) {
      mascotTapCount.current = 0;
      window.clearTimeout(pookieTimer.current);
      setPookieMessage('');
      pointerPaused.current = true;
      setLetterOpen(true);
      return;
    }

    if (mascotTapCount.current === 3) {
      showPookieMessage('Psst... Pookie might be guarding a little secret. Try a few more taps. 💌');
    } else {
      showPookieMessage();
    }

    mascotTapTimer.current = window.setTimeout(() => {
      mascotTapCount.current = 0;
    }, 3500);
  };

  const pickJarNote = () => {
    const message = pickDifferentMessage(jarNotes, previousJarNote.current);
    previousJarNote.current = message;
    setJarNote(message);
  };

  const pickDateIdea = () => {
    const idea = pickDifferentMessage(dateIdeas, previousDateIdea.current);
    previousDateIdea.current = idea;
    setDateIdea(idea);
  };

  const findHiddenCat = (id) => {
    if (foundCats.includes(id)) {
      setCatHuntMessage('You already found that tiny treasure. ♡');
      return;
    }

    const nextFoundCats = [...foundCats, id];
    setFoundCats(nextFoundCats);
    setCatHuntMessage(`${hiddenCatNotes[id]} ${nextFoundCats.length} of 5 cats found.`);
  };

  const dispenseCompliment = () => {
    const fact = pickDifferentMessage(complimentFacts, previousCompliment.current);
    previousCompliment.current = fact;
    setComplimentFact(fact);
    setComplimentsServed((count) => count + 1);
  };

  const startHeartGame = () => {
    setHeartGameScore(0);
    setHeartGameTimeLeft(10);
    setHeartGameWon(false);
    setHeartGameStatus('Go! Catch 5 hearts before the timer runs out.');
    setHeartTargetPosition(Math.floor(Math.random() * 6));
    setHeartGameActive(true);
  };

  const catchHeart = () => {
    if (!heartGameActive) return;

    const nextScore = heartGameScore + 1;
    setHeartGameScore(nextScore);

    if (nextScore >= 5) {
      setHeartGameActive(false);
      setHeartGameWon(true);
      setHeartGameStatus('You did it! Your prize: you make this little world much sweeter. ♡');
    }

    setHeartTargetPosition((position) => {
      const nextPosition = Math.floor(Math.random() * 5);
      return nextPosition >= position ? nextPosition + 1 : nextPosition;
    });
  };

  const handleButtonClick = (event) => {
    if (!(event.target instanceof Element)) return;
    const button = event.target.closest('button');
    if (!button) return;

    const bounds = button.getBoundingClientRect();
    const id = heartPopId.current + 1;
    heartPopId.current = id;
    setHeartPops((pops) => [...pops.slice(-5), {
      id,
      left: bounds.left + bounds.width / 2,
      top: bounds.top + bounds.height / 2,
    }]);
  };

  const openBirthdaySurprise = () => {
    if (!birthdayCountdown.isBirthday) return;
    setBirthdayConfettiRun((run) => run + 1);
    setBirthdayOpen(true);
  };

  const showEasterEgg = useCallback((message) => {
    setEasterEggMessage(message);
    window.clearTimeout(easterEggTimer.current);
    easterEggTimer.current = window.setTimeout(() => setEasterEggMessage(''), 5500);
  }, [letterOpen, pookieMessage]);

  useEffect(() => {
    if (letterOpen && !letterDialog.current?.open) {
      letterDialog.current?.showModal();
      if (!letterUnlocked) nameInput.current?.focus();
    } else if (!letterOpen && letterDialog.current?.open) {
      letterDialog.current.close();
    }
  }, [letterOpen]);

  useEffect(() => {
    if (hiddenLetterOpen && !hiddenLetterDialog.current?.open) {
      hiddenLetterDialog.current?.showModal();
    } else if (!hiddenLetterOpen && hiddenLetterDialog.current?.open) {
      hiddenLetterDialog.current.close();
    }
  }, [hiddenLetterOpen]);

  useEffect(() => {
    const updateCountdown = () => setBirthdayCountdown(getBirthdayCountdown());
    const interval = window.setInterval(updateCountdown, 1000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;

    const gap = 20;
    const choosePosition = (element, avoidRect) => {
      const { width, height } = element.getBoundingClientRect();
      const maxX = Math.max(gap, window.innerWidth - width - gap);
      const maxY = Math.max(gap, window.innerHeight - height - gap);
      let candidate;

      for (let attempt = 0; attempt < 30; attempt += 1) {
        const left = gap + Math.random() * Math.max(0, maxX - gap);
        const top = gap + Math.random() * Math.max(0, maxY - gap);
        candidate = { left, top, right: left + width, bottom: top + height };
        if (
          !avoidRect
          || candidate.right + gap < avoidRect.left
          || candidate.left > avoidRect.right + gap
          || candidate.bottom + gap < avoidRect.top
          || candidate.top > avoidRect.bottom + gap
        ) return { left, top };
      }

      return candidate ? { left: candidate.left, top: candidate.top } : { left: gap, top: gap };
    };

    const isInUse = (element) => (
      element.matches(':hover')
      || element.contains(document.activeElement)
    );

    const moveControls = () => {
      const mascot = mascotRef.current;
      if (!mascot) return;

      const mascotRect = mascot.getBoundingClientRect();
      const mascotBusy = pointerPaused.current || isInUse(mascot);
      if (window.matchMedia('(max-width: 760px)').matches) {
        const compactGap = 12;
        const viewportWidth = document.documentElement.clientWidth;
        const clampPosition = (position, elementRect) => ({
          left: Math.min(
            Math.max(compactGap, viewportWidth - elementRect.width - compactGap),
            Math.max(compactGap, position.left),
          ),
          top: Math.min(
            Math.max(compactGap, window.innerHeight - elementRect.height - compactGap),
            Math.max(compactGap, position.top),
          ),
        });
        const mascotPosition = pookieMessage
          ? {
            left: Math.max(compactGap, viewportWidth - mascotRect.width - compactGap),
            top: Math.max(compactGap, window.innerHeight - mascotRect.height - compactGap),
          }
          : mascotBusy
            ? clampPosition({ left: mascotRect.left, top: mascotRect.top }, mascotRect)
            : {
              left: Math.max(compactGap, viewportWidth - mascotRect.width - compactGap),
              top: Math.max(compactGap, window.innerHeight - mascotRect.height - compactGap),
            };

        setFloatingPositions({ mascot: mascotPosition });
        return;
      }

      const mascotPosition = mascotBusy
        ? { left: mascotRect.left, top: mascotRect.top }
        : choosePosition(mascot);

      setFloatingPositions({ mascot: mascotPosition });
    };

    let timer;
    const scheduleMove = () => {
      timer = window.setTimeout(() => {
        moveControls();
        scheduleMove();
      }, 5000 + Math.random() * 4000);
    };

    moveControls();
    scheduleMove();
    window.addEventListener('resize', moveControls);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('resize', moveControls);
    };
  }, [heartGameActive, pookieMessage]);

  useEffect(() => {
    if (!heartGameActive) return undefined;

    const interval = window.setInterval(() => {
      setHeartGameTimeLeft((timeLeft) => Math.max(0, timeLeft - 1));
    }, 1000);
    return () => window.clearInterval(interval);
  }, [heartGameActive]);

  useEffect(() => {
    if (!heartGameActive || heartGameTimeLeft !== 0) return;

    setHeartGameActive(false);
    setHeartGameStatus(
      heartGameScore >= 5
        ? 'You did it! Your prize: you make this little world much sweeter. ♡'
        : `Time! You caught ${heartGameScore} ${heartGameScore === 1 ? 'heart' : 'hearts'}. Try again for 5!`,
    );
  }, [heartGameActive, heartGameTimeLeft, heartGameScore]);

  useEffect(() => {
    if (birthdayOpen && birthdayCountdown.isBirthday && !birthdayDialog.current?.open) {
      birthdayDialog.current?.showModal();
    } else if ((!birthdayOpen || !birthdayCountdown.isBirthday) && birthdayDialog.current?.open) {
      birthdayDialog.current.close();
    }
  }, [birthdayOpen, birthdayCountdown.isBirthday]);

  useEffect(() => {
    const animations = [];
    const revealSection = (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting || visitedSections.current.has(entry.target)) return;
        visitedSections.current.add(entry.target);
        if (entry.target.classList.contains('reveal-heading')) {
          entry.target.classList.add('is-visible');
          return;
        }
        if (entry.target.id === 'gallery') {
          if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            const deckBounds = deckRef.current?.getBoundingClientRect();
            const cards = galleryRef.current?.querySelectorAll('.photo-card');
            if (deckBounds && cards) {
              const isMobile = window.matchMedia('(max-width: 600px)').matches;
              cards.forEach((card, index) => {
                const bounds = card.getBoundingClientRect();
                const rotation = getComputedStyle(card).getPropertyValue('--card-rotation').trim() || '0deg';
                const animation = card.animate(
                  [
                    {
                      transform: `translate(${deckBounds.left + deckBounds.width / 2 - (bounds.left + bounds.width / 2)}px, ${deckBounds.top + deckBounds.height / 2 - (bounds.top + bounds.height / 2)}px) scale(.3) rotate(${rotation})`,
                      opacity: 0,
                    },
                    { transform: `rotate(${rotation})`, opacity: 1 },
                  ],
                  {
                    duration: isMobile ? 500 : 700,
                    delay: index * (isMobile ? 22 : 42),
                    easing: 'cubic-bezier(.22, 1, .36, 1)',
                    fill: 'both',
                  },
                );
                animation.onfinish = () => animation.cancel();
                animations.push(animation);
              });
            }
          }
          setGalleryRevealed(true);
        }
        showPookieMessage();
      });
    };
    const observer = new IntersectionObserver(revealSection, { threshold: 0.35 });
    const galleryObserver = new IntersectionObserver(revealSection, { threshold: 0.1 });
    const sections = document.querySelectorAll('.intro-card, #mixtape, #message-jar, #date-ideas');
    const headings = document.querySelectorAll('.reveal-heading');

    sections.forEach((section) => observer.observe(section));
    headings.forEach((heading) => observer.observe(heading));
    const gallery = document.querySelector('#gallery');
    if (gallery) galleryObserver.observe(gallery);
    return () => {
      observer.disconnect();
      galleryObserver.disconnect();
      animations.forEach((animation) => animation.cancel());
    };
  }, [currentPage]);

  useEffect(() => {
    const onKeyDown = (event) => {
      if (
        event.target instanceof HTMLInputElement
        || event.target instanceof HTMLTextAreaElement
        || (event.target instanceof HTMLElement && event.target.isContentEditable)
      ) return;

      keySequence.current = [...keySequence.current, event.key].slice(-konamiCode.length);
      if (keySequence.current.join('|') === konamiCode.join('|')) {
        setPartyMode(true);
        window.setTimeout(() => setPartyMode(false), 4000);
        showEasterEgg('You found the retro cheat code! Pookie says: legendary move. ✨');
        keySequence.current = [];
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showEasterEgg]);

  useEffect(() => () => {
    window.clearTimeout(pookieTimer.current);
    window.clearTimeout(mascotTapTimer.current);
    window.clearTimeout(mascotHappyTimer.current);
    window.clearTimeout(easterEggTimer.current);
    window.clearTimeout(pageTurnTimer.current);
    window.clearTimeout(pageClickTimer.current);
  }, []);

  const closeLetter = () => {
    pointerPaused.current = false;
    setLetterOpen(false);
  };

  const openHiddenLetter = () => {
    hiddenLetterClicks.current += 1;

    if (hiddenLetterClicks.current >= 7) {
      hiddenLetterClicks.current = 0;
      setHiddenLetterOpen(true);
      showEasterEgg('You found the tiny hidden letter tucked behind the sparkle. ✨');
      return;
    }

    if (hiddenLetterClicks.current >= 3) {
      showEasterEgg('There is a secret sparkle hiding in plain sight. Keep looking. ✦');
    }
  };

  const checkName = (event) => {
    event.preventDefault();
    if (secretNames.has(nameGuess.trim().toLowerCase())) {
      setLetterUnlocked(true);
      setNameError('');
      setNameGuess('');
    } else {
      setNameError('Hmm, that is not the secret name. Try the name of the person who made this little world ✨');
    }
  };

  const currentPageIndex = sitePages.indexOf(currentPage);
  const nextPagePath = sitePages[currentPageIndex + 1] || null;
  const websiteTaskbarApp = desktopPageApps.find((app) => app.page === currentPage) || desktopPageApps[0];

  const startPageDrag = (event) => {
    if (!nextPagePath || pageIsTearing || !event.isPrimary || event.button !== 0) return;
    if (event.target instanceof Element && event.target.closest('a, button, input, textarea, select, summary, video, label, [contenteditable="true"]')) return;

    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    const bounds = event.currentTarget.getBoundingClientRect();
    pageDragOrigin.current = { x: event.clientX, y: event.clientY };
    pageDragCurrent.current = {
      x: 0,
      y: 0,
      angle: 0,
      rotateX: 0,
      rotateY: 0,
      width: bounds.width,
      height: bounds.height,
      startX: event.clientX - bounds.left,
      startY: event.clientY - bounds.top,
      pointerX: event.clientX - bounds.left,
      pointerY: event.clientY - bounds.top,
    };
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setPageDrag(pageDragCurrent.current);
    }
  };

  const movePageDrag = (event) => {
    if (!pageDragOrigin.current || pageIsTearing) return;

    const bounds = event.currentTarget.getBoundingClientRect();
    const x = event.clientX - pageDragOrigin.current.x;
    const y = event.clientY - pageDragOrigin.current.y;
    const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
    const initialDrag = pageDragCurrent.current;
    pageDragCurrent.current = {
      x: x * 0.78,
      y: y * 0.78,
      angle: clamp(x / bounds.width * 5, -8, 8),
      rotateX: clamp(-y / bounds.height * 10, -9, 9),
      rotateY: clamp(x / bounds.width * 12, -11, 11),
      width: initialDrag.width,
      height: initialDrag.height,
      startX: initialDrag.startX,
      startY: initialDrag.startY,
      pointerX: event.clientX - bounds.left,
      pointerY: event.clientY - bounds.top,
    };
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setPageDrag(pageDragCurrent.current);
    }
  };

  const finishPageDrag = () => {
    if (!pageDragOrigin.current) return;

    const finalDrag = pageDragCurrent.current;
    const distance = finalDrag ? Math.hypot(finalDrag.x, finalDrag.y) / 0.78 : 0;
    pageDragOrigin.current = null;
    pageDragCurrent.current = null;

    if (nextPagePath && distance >= Math.max(105, window.innerWidth * 0.12)) {
      suppressPageClick.current = true;
      window.clearTimeout(pageClickTimer.current);
      pageClickTimer.current = window.setTimeout(() => {
        suppressPageClick.current = false;
      }, 700);
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        setPageDrag(null);
        window.location.hash = nextPagePath;
        return;
      }

      setPageIsTearing(true);
      pageTurnTimer.current = window.setTimeout(() => {
        window.location.hash = nextPagePath;
        setPageIsTearing(false);
        setPageDrag(null);
      }, 650);
    } else {
      setPageDrag(null);
    }
  };

  const cancelPageDrag = () => {
    pageDragOrigin.current = null;
    pageDragCurrent.current = null;
    setPageDrag(null);
  };

  const suppressClickAfterDrag = (event) => {
    if (!suppressPageClick.current) return;
    event.preventDefault();
    event.stopPropagation();
    suppressPageClick.current = false;
    window.clearTimeout(pageClickTimer.current);
  };

  const tearPath = (() => {
    if (!pageDrag) return '';
    const dx = pageDrag.pointerX - pageDrag.startX;
    const dy = pageDrag.pointerY - pageDrag.startY;
    const length = Math.hypot(dx, dy);
    if (length < 8) return '';

    const segments = Math.max(8, Math.ceil(length / 10));
    const normalX = -dy / length;
    const normalY = dx / length;
    const points = Array.from({ length: segments + 1 }, (_, index) => {
      const progress = index / segments;
      const wave = index === 0 || index === segments ? 0 : Math.sin(index * 2.37) * Math.min(6, length * 0.018);
      return `${pageDrag.startX + dx * progress + normalX * wave} ${pageDrag.startY + dy * progress + normalY * wave}`;
    });
    return `M ${points.join(' L ')}`;
  })();

  return (
    <div
      ref={desktopEnvironment}
      className={`desktop-environment wallpaper-${desktopWallpaper} icon-style-${desktopIconStyle} icon-size-${desktopIconSize}${isEmbeddedDesktopPage ? ' is-embedded-page-window' : ''}`}
      onPointerMove={(event) => {
        moveDesktopIconInteraction(event);
        moveDesktopStickerInteraction(event);
        moveDesktopWindowInteraction(event);
      }}
      onPointerUp={(event) => {
        finishDesktopIconInteraction(event);
        finishDesktopStickerInteraction(event);
        finishDesktopWindowInteraction(event);
      }}
      onPointerCancel={(event) => {
        finishDesktopIconInteraction(event);
        finishDesktopStickerInteraction(event);
        finishDesktopWindowInteraction(event);
      }}
      onClick={() => {
        setStartMenuOpen(false);
        setDesktopContextMenu(null);
      }}
      onContextMenu={showDesktopContextMenu}
    >
      <div className="desktop-wallpaper" aria-hidden="true">
        <video
          className="desktop-wallpaper-video"
          autoPlay={!window.matchMedia('(prefers-reduced-motion: reduce)').matches}
          loop
          muted
          playsInline
          preload="metadata"
        >
          <source src="/asmita-ambient-loop.mp4" type="video/mp4" />
        </video>
        <span className="desktop-wallpaper-tint" />
      </div>
      <div className="desktop-status" aria-hidden="true">YASHI.EXE · Y2K SYSTEM ONLINE</div>
      <div ref={desktopIconsElement} className="desktop-icons" role="group" aria-label="Desktop applications">
        {desktopPageApps.map((app) => (
          <button
            className={`desktop-icon${selectedDesktopIcon === app.id ? ' is-selected' : ''}${desktopIconDragId === app.id ? ' is-dragging' : ''}`}
            key={app.id}
            type="button"
            draggable={false}
            aria-pressed={selectedDesktopIcon === app.id}
            style={{
              '--desktop-icon-x': `${desktopIconPositions[app.id].x}px`,
              '--desktop-icon-y': `${desktopIconPositions[app.id].y}px`,
            }}
            onPointerDown={(event) => startDesktopIconDrag(event, app.id)}
            onClick={(event) => selectDesktopIcon(event, app.id)}
            onDoubleClick={(event) => activateDesktopIcon(event, app.id)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                activateDesktopIcon(event, app.id);
              }
            }}
          >
            <span className="desktop-icon-art"><DesktopPixelIcon appId={app.id} /></span>
            <span>{app.label}</span>
          </button>
        ))}
        {desktopUtilityApps.map((app) => (
          <button
            className={`desktop-icon${selectedDesktopIcon === app.id ? ' is-selected' : ''}${desktopIconDragId === app.id ? ' is-dragging' : ''}`}
            key={app.id}
            type="button"
            draggable={false}
            aria-pressed={selectedDesktopIcon === app.id}
            style={{
              '--desktop-icon-x': `${desktopIconPositions[app.id].x}px`,
              '--desktop-icon-y': `${desktopIconPositions[app.id].y}px`,
            }}
            onPointerDown={(event) => startDesktopIconDrag(event, app.id)}
            onClick={(event) => selectDesktopIcon(event, app.id)}
            onDoubleClick={(event) => activateDesktopIcon(event, app.id)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                activateDesktopIcon(event, app.id);
              }
            }}
          >
            <span className="desktop-icon-art"><DesktopPixelIcon appId={app.id} /></span>
            <span>{app.label}</span>
          </button>
        ))}
      </div>

      <div className="desktop-sticker-layer" role="group" aria-label="Desktop stickers">
        {desktopStickers.map((sticker) => (
          <span
            className={`desktop-sticker-position${desktopStickerDragId === sticker.id ? ' is-dragging' : ''}`}
            key={sticker.id}
            style={{
              '--desktop-sticker-x': `${sticker.x}px`,
              '--desktop-sticker-y': `${sticker.y}px`,
            }}
          >
            <button
              type="button"
              className="desktop-sticker"
              aria-label={`Move ${sticker.emoji} sticker`}
              onPointerDown={(event) => startDesktopStickerDrag(event, sticker.id)}
              onDoubleClick={(event) => {
                if (Date.now() < suppressDesktopStickerClickUntil.current) {
                  event.preventDefault();
                  return;
                }
                removeDesktopSticker(sticker.id);
              }}
            >{sticker.emoji}</button>
            <button
              type="button"
              className="desktop-sticker-remove"
              aria-label={`Remove ${sticker.emoji} sticker`}
              onClick={() => removeDesktopSticker(sticker.id)}
            >×</button>
          </span>
        ))}
      </div>

      {websiteWindow.open && (
        <section
          className={`desktop-window desktop-window--website${websiteWindow.maximized ? ' is-maximized' : ''}${websiteWindow.minimized ? ' is-minimized' : ''}${websiteWindow.closing ? ' is-closing' : ''}`}
          style={{
            zIndex: websiteWindow.zIndex,
            ...(websiteWindow.maximized ? {} : {
              left: websiteWindow.x === null ? undefined : `${websiteWindow.x}px`,
              top: websiteWindow.y === null ? undefined : `${websiteWindow.y}px`,
              width: websiteWindow.width === null ? undefined : `${websiteWindow.width}px`,
              height: websiteWindow.height === null ? undefined : `${websiteWindow.height}px`,
            }),
          }}
          aria-labelledby="desktop-window-title-website"
          onPointerDown={() => focusDesktopWindow('website')}
        >
          <header
            className="desktop-window-titlebar"
            onPointerDown={(event) => startDesktopWindowDrag(event, 'website')}
          >
            <span className="desktop-window-app-icon"><DesktopPixelIcon appId={websiteTaskbarApp.id} /></span>
            <strong id="desktop-window-title-website">YASHI.exe — {pageLabels[currentPage]}</strong>
            <div className="desktop-window-controls">
              <button type="button"               aria-label="Minimize YASHI.exe" onClick={() => minimizeDesktopWindow('website')}>−</button>
              <button
                type="button"
                aria-label={websiteWindow.maximized ? 'Restore YASHI.exe' : 'Maximize YASHI.exe'}
                onClick={() => toggleMaximizeDesktopWindow('website')}
              >{websiteWindow.maximized ? '❐' : '□'}</button>
              <button type="button" aria-label="Close YASHI.exe" onClick={() => closeDesktopWindow('website')}>×</button>
            </div>
          </header>
          <div className="desktop-window-content">
    <div className={partyMode ? 'site party-mode' : 'site'} id="top" onClick={handleButtonClick}>
      <ElementTracker />
      <a
        className="skip-link"
        href="#site-main"
        onClick={(event) => {
          event.preventDefault();
          const mainContent = event.currentTarget.closest('.site')?.querySelector('#site-main');
          mainContent?.focus();
          mainContent?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }}
      >
        Skip to content
      </a>
      <div className="top-strip" aria-label="Site status">
        <span>✿ YASHI'S LITTLE CORNER OF THE INTERNET ✿</span>
        <span className="online"><i /> ONLINE & THINKING OF YOU<button type="button" className="top-strip-secret" onClick={openHiddenLetter} aria-label="A tiny hidden sparkle">✦</button></span>
      </div>

      <header className="site-header">
        <a
          className="wordmark"
          href="#home"
          aria-label="A Little World Called YASHI home"
          onClick={() => {
            wordmarkClicks.current += 1;
            if (wordmarkClicks.current >= 5) {
              showEasterEgg('You found the secret fan club. Membership: you, me, and Pookie. ♡');
              wordmarkClicks.current = 0;
            }
          }}
        >
          <span className="wordmark-star">✳</span> YASHI.exe
        </a>
        <nav className="site-navigation" aria-label="Main navigation">
          {desktopPageApps.map((app) => (
            <a key={app.id} href={`#${app.page}`} aria-current={currentPage === app.page ? 'page' : undefined}>
              {app.page === 'home' ? 'Home' : app.label}
            </a>
          ))}
        </nav>
      </header>

      <main
        id="site-main"
        tabIndex={-1}
        className={`${nextPagePath ? 'is-page-tearable' : ''}${pageDrag ? ' is-page-dragging' : ''}${pageIsTearing ? ' is-page-turning' : ''}`}
        onPointerDown={startPageDrag}
        onPointerMove={movePageDrag}
        onPointerUp={finishPageDrag}
        onPointerCancel={cancelPageDrag}
        onClickCapture={suppressClickAfterDrag}
        style={pageDrag ? {
          '--page-drag-x': `${pageDrag.x}px`,
          '--page-drag-y': `${pageDrag.y}px`,
          '--page-drag-angle': `${pageDrag.angle}deg`,
          '--page-rotate-x': `${pageDrag.rotateX}deg`,
          '--page-rotate-y': `${pageDrag.rotateY}deg`,
          '--tear-warp-scale': `${Math.min(24, Math.hypot(pageDrag.x, pageDrag.y) * 0.065)}px`,
          '--tear-origin-x': `${(pageDrag.startX / pageDrag.width) * 100}%`,
          '--tear-origin-y': `${(pageDrag.startY / pageDrag.height) * 100}%`,
          '--page-exit-x': `${Math.sign(pageDrag.x || 1) * Math.max(window.innerWidth * 0.75, Math.abs(pageDrag.x) * 1.5)}px`,
          '--page-exit-y': `${pageDrag.y - Math.max(window.innerHeight * 0.8, Math.abs(pageDrag.y) * 1.5)}px`,
        } : undefined}
      >
        <svg className="paper-filter-definitions" aria-hidden="true" focusable="false">
          <filter id="paper-ripple" x="-5%" y="-5%" width="110%" height="110%">
            <feTurbulence type="fractalNoise" baseFrequency=".012 .02" numOctaves="2" seed="3" result="paper-noise" />
            <feDisplacementMap in="SourceGraphic" in2="paper-noise" scale={pageDrag ? Math.min(24, Math.hypot(pageDrag.x, pageDrag.y) * 0.065) : 0} xChannelSelector="R" yChannelSelector="G" />
          </filter>
        </svg>
        {pageDrag && tearPath && (
          <svg
            className="page-tear-trace"
            viewBox={`0 0 ${pageDrag.width} ${pageDrag.height}`}
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <path className="page-tear-trace-shadow" d={tearPath} />
            <path className="page-tear-trace-edge" d={tearPath} />
          </svg>
        )}
        {currentPage === 'home' && (
          <div className="page-content page-content--home" id="home">
        <section className="hero" aria-labelledby="hero-title">
          <div className="hero-sticker sticker-top">100%<br />cutie</div>
          <div className="hero-copy">
            <p className="eyebrow"><span>✦</span> CELEBRATING YASHI'S 18TH BIRTHDAY <span>✦</span></p>
            <h1 id="hero-title">A Little World<br />Called <span>YASHI</span><b>♡</b></h1>
            <p className="hero-intro">A tiny corner of the internet for your 18th birthday, made for one very lovely human. (Yes, you.)</p>
            <div className="hero-actions">
              <a className="button button-pink" href="#playroom">come on in <span>↓</span></a>
              <a className="hero-secondary-link" href="#scrapbook">peek at the scrapbook ↗</a>
            </div>
            <p className="hero-microcopy">best viewed with a little daydreaming</p>
          </div>
          <div className="hero-art" aria-label="Yashi's 18th birthday portrait">
            <div className="hero-sparkle sparkle-one">✦</div>
            <div className="hero-sparkle sparkle-two">♡</div>
            <div className="hero-photo">
              <ResponsivePhoto photo={photos[17]} sizes="(max-width: 600px) 70vw, 270px" loading="eager" />
              <span className="photo-label">HAPPY 18TH, YASHI ✧</span>
            </div>
            <HiddenCatSticker
              id="hero"
              placement="hero"
              variant="starry"
              isFound={foundCats.includes('hero')}
              onFind={findHiddenCat}
            />
            <div className="hero-sticker sticker-bottom">ur<br />a star!</div>
          </div>
          <div className="hero-scribble" aria-hidden="true">♡</div>
        </section>

        <div className="ticker" aria-label="A little reminder">
          <div className="ticker-track">
            {Array.from({ length: 4 }, (_, index) => (
              <span key={index}>MADE WITH A SILLY AMOUNT OF AFFECTION <b>♥</b> YASHI FAN CLUB PRESIDENT: ME <b>♥</b> YOU MAKE THE INTERNET CUTER <b>♥</b>&nbsp;</span>
            ))}
          </div>
        </div>

        <section className="intro-card">
          <div className="intro-icon" aria-hidden="true">♡</div>
          <div>
            <p className="eyebrow">A NOTE FROM YOUR INTERNET BESTIE</p>
            <h2>Some people just make<br className="desktop-break" /> everything a little brighter.</h2>
            <p>This little webpage is a pocket-sized reminder that you are pretty wonderful, YASHI. Click around, stay awhile, and take a tiny piece of happy with you.</p>
            <p><a href="https://www.instagram.com/yashhiii_p/" target="_blank" rel="noreferrer">@yashhiii_p</a></p>
          </div>
          <HiddenCatSticker
            id="intro"
            placement="intro"
            variant="wink"
            isFound={foundCats.includes('intro')}
            onFind={findHiddenCat}
          />
        </section>
          </div>
        )}

        {currentPage === 'scrapbook' && (
          <div className="page-content page-content--scrapbook" id="scrapbook">
        <section className={`gallery-section section-wrap${galleryRevealed ? ' is-dealt' : ''}`} id="gallery" ref={galleryRef} aria-labelledby="gallery-title">
          <div className="section-heading">
            <div>
              <p className="eyebrow">A VERY IMPORTANT COLLECTION</p>
              <h2 className="reveal-heading" id="gallery-title">The YASHI scrapbook <span>✿</span></h2>
            </div>
            <p className="section-aside">little windows<br />into your world ♡</p>
          </div>
          <div className="photo-deck" ref={deckRef} aria-hidden="true">
            <span className="deck-card deck-card-back" />
            <span className="deck-card deck-card-middle" />
            <span className="deck-card deck-card-front"><span>♡</span></span>
            <span className="deck-label">LITTLE MEMORIES</span>
          </div>
          <PhotoWeb>
            {photos.map((photo, index) => (
              <figure className={`photo-card photo-card-${(index % 4) + 1}`} key={photo.src}>
                <span className="photo-frame">
                  <ResponsivePhoto
                    photo={photo}
                    sizes="(max-width: 520px) 45vw, (max-width: 760px) 30vw, 350px"
                    loading={index < 3 ? 'eager' : 'lazy'}
                  />
                  <span className="photo-number">{String(index + 1).padStart(2, '0')} / {photos.length}</span>
                </span>
                <figcaption className="photo-caption"><span>{photo.caption}</span><b>♡</b></figcaption>
              </figure>
            ))}
          </PhotoWeb>
          <p className="gallery-footnote">
            little memories, gathered with a whole lot of love <span>✧</span>
            <span className="cat-sticker cat-sticker--inline" aria-hidden="true"><CatStickerArt variant="pink" /></span>
          </p>
        </section>

          </div>
        )}

        {currentPage === 'playroom' && (
          <div className="page-content page-content--playroom" id="playroom">
        <section className="cat-hunt section-wrap" aria-labelledby="cat-hunt-title">
          <div className="cat-hunt-heading">
            <p className="eyebrow">A TINY SIDE QUEST</p>
            <h2 id="cat-hunt-title">Find the 5 tiny cats</h2>
          </div>
          <strong className="cat-hunt-count">{foundCats.length} / 5 found</strong>
          <p className="cat-hunt-message" role="status" aria-live="polite" aria-atomic="true">
            {foundCats.length === 5
              ? `You found them all! ${catHuntMessage} Bonus note: you make ordinary days feel like something worth saving. ♡`
              : catHuntMessage || 'Look for the five interactive cat stickers across Home, Scrapbook, and Playroom.'}
          </p>
        </section>
        <PhotoBooth />
        <section className="message-jar-section section-wrap" id="message-jar" aria-labelledby="message-jar-title">
          <div className="message-jar-card">
            <div className="jar-illustration" aria-hidden="true">
              <span className="jar-lid" />
              <div className="jar-glass">
                <span>♥</span><span>✿</span><span>♥</span><span>✧</span><span>♥</span>
                <span className="jar-label">OPEN WHEN<br />YOU NEED A SMILE</span>
              </div>
              <span className="jar-sparkle jar-sparkle-one">✦</span>
              <span className="jar-sparkle jar-sparkle-two">♡</span>
            </div>
            <div className="message-jar-copy">
              <p className="eyebrow">A LITTLE PICK-ME-UP, ON DEMAND</p>
              <h2 className="reveal-heading" id="message-jar-title">The happy-thought jar</h2>
              <p>Pick a tiny note whenever you need a smile. Pookie filled this jar up with them just for you.</p>
              <button className="button button-pink" type="button" onClick={pickJarNote}>
                pick a little note <span>✧</span>
              </button>
              <p key={jarNote || 'empty'} className={`jar-note${jarNote ? ' has-note' : ''}`} aria-live="polite" aria-atomic="true">
                {jarNote || 'your next little happy is waiting right here ♡'}
              </p>
            </div>
            <HiddenCatSticker
              id="jar"
              placement="jar"
              variant="sleepy"
              isFound={foundCats.includes('jar')}
              onFind={findHiddenCat}
            />
          </div>
        </section>

        <section className="date-ideas section-wrap" id="date-ideas" aria-labelledby="date-ideas-title">
          <div className="date-ideas-card">
            <span className="date-ideas-deco" aria-hidden="true">♡</span>
            <HiddenCatSticker
              id="date"
              placement="date"
              variant="marker"
              isFound={foundCats.includes('date')}
              onFind={findHiddenCat}
            />
            <p className="eyebrow">A TINY PLAN FOR TWO</p>
            <h2 className="reveal-heading" id="date-ideas-title">The next-date generator</h2>
            <p>Need a little inspiration? Pookie's got a sweet idea for your next hangout.</p>
            <button type="button" className="button button-dark" onClick={pickDateIdea}>
              {dateIdea ? 'give us another idea' : 'surprise us'} <span>✧</span>
            </button>
            <p className={`date-idea${dateIdea ? ' has-idea' : ''}`} aria-live="polite" aria-atomic="true">
              {dateIdea || 'your next little adventure is one click away ♡'}
            </p>
          </div>
        </section>

        <section className="compliment-machine section-wrap" aria-labelledby="compliment-title">
          <div className="compliment-machine-card">
            <span className="compliment-machine-star" aria-hidden="true">✷</span>
            <p className="eyebrow">A VERY IMPORTANT INTERNET SERVICE</p>
            <h2 id="compliment-title">Compliment vending machine</h2>
            <p className="compliment-ticket" aria-live="polite" aria-atomic="true">{complimentFact}</p>
            <button type="button" className="button button-pink" onClick={dispenseCompliment}>
              dispense a compliment <span>✧</span>
            </button>
            <p className="compliment-counter">compliments dispensed: {complimentsServed.toString().padStart(3, '0')}</p>
          </div>
        </section>

        <section className="heart-game section-wrap" aria-labelledby="heart-game-title">
          <div className="heart-game-card">
            <div className="heart-game-copy">
              <p className="eyebrow">READY, SET, CATCH!</p>
              <h2 id="heart-game-title">Catch the hearts</h2>
              <p>Tap the heart 5 times in 10 seconds to win a tiny prize.</p>
              <p className="heart-game-score">
                time <strong>{heartGameTimeLeft}s</strong><span aria-hidden="true"> · </span>
                hearts <strong>{heartGameScore}/5</strong>
              </p>
              <p className="heart-game-status" role="status" aria-live="polite" aria-atomic="true">
                {heartGameStatus || 'The heart is waiting for you. ♡'}
              </p>
              <button type="button" className="button button-dark" onClick={startHeartGame}>
                {heartGameActive ? 'restart the game' : 'start the game'} <span>♡</span>
              </button>
            </div>
            <div className={`heart-game-board${heartGameActive ? ' is-active' : ''}${heartGameWon ? ' is-reward' : ''}`} role="group" aria-label="Catch the heart game board">
              {heartGameWon ? (
                <video
                  src="/yashi-birthday-game.mp4"
                  autoPlay
                  loop
                  muted
                  playsInline
                  preload="metadata"
                  aria-label="Looping birthday celebration video reward"
                />
              ) : heartGameActive ? (
                <button
                  type="button"
                  className="heart-game-target"
                  style={{
                    gridColumn: (heartTargetPosition % 3) + 1,
                    gridRow: Math.floor(heartTargetPosition / 3) + 1,
                  }}
                  onClick={catchHeart}
                  aria-label="Catch the heart"
                >♥</button>
              ) : (
                <span className="heart-game-placeholder" aria-hidden="true">♡</span>
              )}
            </div>
          </div>
        </section>
          </div>
        )}

        {currentPage === 'birthday' && (
          <div className="page-content page-content--birthday" id="birthday">
        <section className="birthday-teaser section-wrap" aria-labelledby="birthday-title">
          <span className="birthday-teaser-sparkle" aria-hidden="true">✦</span>
          <span className="cat-sticker cat-sticker--birthday" aria-hidden="true"><CatStickerArt variant="lavender" /></span>
          <p className="eyebrow">DECEMBER 16 · YASHI'S 18TH</p>
          <h2 className="reveal-heading" id="birthday-title">Your 18th birthday surprise is counting down...</h2>
          <p className="birthday-teaser-copy">Pookie is keeping one more tiny secret safe for your big day.</p>
          {!birthdayCountdown.isBirthday ? (
            <div className="birthday-countdown" aria-label="Time remaining until December 16">
              <span><strong>{birthdayCountdown.days}</strong><small>days</small></span>
              <b>:</b>
              <span><strong>{String(birthdayCountdown.hours).padStart(2, '0')}</strong><small>hours</small></span>
              <b>:</b>
              <span><strong>{String(birthdayCountdown.minutes).padStart(2, '0')}</strong><small>minutes</small></span>
              <b>:</b>
              <span><strong>{String(birthdayCountdown.seconds).padStart(2, '0')}</strong><small>seconds</small></span>
            </div>
          ) : (
            <p className="birthday-is-today" role="status">It's your day, YASHI! The secret is ready. ♡</p>
          )}
          <button
            type="button"
            className="button button-pink"
            disabled={!birthdayCountdown.isBirthday}
            onClick={openBirthdaySurprise}
          >
            {birthdayCountdown.isBirthday ? 'open your birthday surprise' : 'sealed until December 16'} <span>{birthdayCountdown.isBirthday ? '♡' : '🔒'}</span>
          </button>
        </section>
          </div>
        )}

      </main>

      <footer className="site-footer">
        <span className="cat-sticker cat-sticker--footer" aria-hidden="true"><CatStickerArt variant="wink" /></span>
        <a href="#home" className="footer-wordmark">YASHI.exe</a>
        <p>made on the internet, with extra love <span>♥</span></p>
        <button
          type="button"
          className="easter-egg"
          onClick={() => {
            titleClicks.current += 1;
            if (titleClicks.current >= 5) {
              showEasterEgg("You found a secret: you're someone's favorite notification. ♡");
              titleClicks.current = 0;
            }
          }}
          aria-label="A tiny hidden surprise"
        >✿</button>
      </footer>
      {easterEggMessage && <p className="easter-message" role="status" aria-live="polite">{easterEggMessage}</p>}
      <div className="heart-pop-layer" aria-hidden="true">
        {heartPops.map((heart) => (
          <span
            className="heart-pop"
            key={heart.id}
            style={{ left: heart.left, top: heart.top }}
            onAnimationEnd={() => setHeartPops((pops) => pops.filter((item) => item.id !== heart.id))}
          >♡</span>
        ))}
      </div>

      <div
        className={`mascot-wrap${currentPage === 'birthday' ? '' : ' is-floating'}${pookieMessage ? ' has-message' : ''}${heartGameActive ? ' is-game-active' : ''}`}
        ref={mascotRef}
        style={currentPage !== 'birthday' && floatingPositions.mascot ? {
          left: `${floatingPositions.mascot.left}px`,
          top: `${floatingPositions.mascot.top}px`,
          right: 'auto',
          bottom: 'auto',
        } : undefined}
        onPointerEnter={(event) => {
          if (event.pointerType === 'mouse') {
            pointerInsideMascot.current = true;
            pointerPaused.current = true;
            makeMascotHappy();
          }
        }}
        onPointerLeave={(event) => {
          if (event.pointerType === 'mouse') {
            pointerInsideMascot.current = false;
            if (!pookieMessage && !letterOpen) pointerPaused.current = false;
          }
        }}
      >
        <button
          type="button"
          className={`mascot${mascotHappy ? ' is-happy' : ''}`}
          onPointerDown={() => { pointerPaused.current = true; }}
          onClick={handleMascotTap}
          aria-label="Pookie the mascot. Tap for a sweet message and a hidden surprise"
          title="Pookie has a little secret tucked away..."
        >
          <span className="mascot-sparkle" aria-hidden="true">✦</span>
          <span className="mascot-face" aria-hidden="true">
            <span className="mascot-eye-row">
              <i className="mascot-eye"><b /></i>
              <i className="mascot-eye"><b /></i>
            </span>
            <span className="mascot-blush"><i /><i /></span>
            <span className="mascot-mouth" />
          </span>
          <span className="mascot-label">pookie!</span>
        </button>
        {pookieMessage && (
          <div className="mascot-bubble">
            <span className="mascot-note-title">POOKIE'S LITTLE NOTE</span>
            <button type="button" className="bubble-close" onClick={dismissPookieMessage} aria-label="Dismiss Pookie's message">×</button>
            <p role="status" aria-live="polite">{pookieMessage}</p>
          </div>
        )}
      </div>

      <dialog
        className="letter-dialog"
        ref={letterDialog}
        onClose={() => {
          pointerPaused.current = false;
          setLetterOpen(false);
        }}
        onClick={(event) => { if (event.target === letterDialog.current) closeLetter(); }}
        aria-labelledby="letter-heading"
      >
        <button className="dialog-close" type="button" onClick={closeLetter} aria-label="Close letter">×</button>
        {!letterUnlocked ? (
          <div className="letter-content">
            <span className="letter-icon" aria-hidden="true">💌</span>
            <p className="eyebrow">POOKIE'S SECRET MAIL</p>
            <h2 id="letter-heading">Only the right person<br />can open this one...</h2>
            <p>Tell me the name of the person who made this little world for you.</p>
            <form onSubmit={checkName}>
              <label htmlFor="secret-name">Their name</label>
              <input
                id="secret-name"
                ref={nameInput}
                value={nameGuess}
                onChange={(event) => { setNameGuess(event.target.value); setNameError(''); }}
                autoComplete="off"
                required
                placeholder="type a name..."
              />
              {nameError && <p className="form-error" role="alert">{nameError}</p>}
              <button className="button button-pink" type="submit">open my letter <span>♡</span></button>
            </form>
            <p className="hint">You found Pookie's hidden letter. The secret name is the key. ♡</p>
          </div>
        ) : (
          <div className="letter-content letter-revealed">
            <span className="letter-icon" aria-hidden="true">💌</span>
            <p className="eyebrow">A LITTLE LETTER, JUST FOR YOU</p>
            <h2 id="letter-heading">Dear YASHI,</h2>
            <p className="letter-body">If this tiny corner of the internet made you smile even a little, then it did exactly what it was made to do. You bring a lovely kind of magic wherever you go, and I hope you never forget how special you are. Keep being your wonderful self, okay?</p>
            <p className="letter-signoff">With a little extra affection,<br /><strong>Rohan / Suprit ♡</strong></p>
            <button className="button button-dark" type="button" onClick={closeLetter}>keep this feeling <span>✧</span></button>
          </div>
        )}
      </dialog>

      <dialog
        className="letter-dialog secret-letter-dialog"
        ref={hiddenLetterDialog}
        onClose={() => setHiddenLetterOpen(false)}
        onClick={(event) => { if (event.target === hiddenLetterDialog.current) setHiddenLetterOpen(false); }}
        aria-labelledby="hidden-letter-heading"
      >
        <button className="dialog-close" type="button" onClick={() => setHiddenLetterOpen(false)} aria-label="Close the hidden letter">×</button>
        <div className="letter-content letter-revealed">
          <span className="letter-icon" aria-hidden="true">✦</span>
          <p className="eyebrow">A TINY SECRET, KEPT FOR LATER</p>
          <h2 id="hidden-letter-heading">For YASHI, who makes everything softer.</h2>
          <p className="letter-body">Some little treasures are not meant to be obvious. They are hidden in the quiet corners, waiting for the right person to notice them. And you are exactly the kind of person who deserves to find them. You are kind, bright, and so much more lovely than you know. Keep being the warm, beautiful light that you are.</p>
          <p className="letter-signoff">With a tiny little sparkle and a whole lot of love,<br /><strong>the secret keeper ♡</strong></p>
          <button className="button button-dark" type="button" onClick={() => setHiddenLetterOpen(false)}>keep this sparkle <span>✧</span></button>
        </div>
      </dialog>

      <dialog
        className="birthday-dialog"
        ref={birthdayDialog}
        onClose={() => setBirthdayOpen(false)}
        onClick={(event) => { if (event.target === birthdayDialog.current) birthdayDialog.current.close(); }}
        aria-labelledby="birthday-surprise-title"
      >
        <button className="dialog-close" type="button" onClick={() => birthdayDialog.current?.close()} aria-label="Close birthday surprise">×</button>
        <div className="birthday-confetti" key={birthdayConfettiRun} aria-hidden="true">
          {birthdayConfettiPieces.map((piece) => (
            <span
              key={piece}
              style={{
                '--confetti-x': `${(piece * 37) % 100}%`,
                '--confetti-delay': `${(piece % 9) * 55}ms`,
                '--confetti-drift': `${((piece * 17) % 100) - 50}px`,
                '--confetti-color': birthdayConfettiColors[piece % birthdayConfettiColors.length],
              }}
            />
          ))}
        </div>
        <div className="birthday-content">
          <span className="birthday-cake" aria-hidden="true">🎂</span>
          <p className="eyebrow">TODAY IS ALL YOURS</p>
          <h2 id="birthday-surprise-title">Happy 18th birthday, YASHI!</h2>
          <p className="birthday-message">Here’s to 18: big laughs, soft days, favorite songs, and a hundred little reasons to feel loved. I hope this next trip around the sun brings you all the joy you give everyone else.</p>
          <div className="birthday-photos" aria-label="A few of Yashi's birthday memories">
            {[photos[0], photos[8], photos[17]].map((photo) => (
              <ResponsivePhoto
                photo={photo}
                sizes="(max-width: 520px) 28vw, 138px"
                key={photo.src}
              />
            ))}
          </div>
          <p className="birthday-music-note">There's a song waiting just for you ♡</p>
          <button type="button" className="button button-dark" onClick={() => openUtilityWindow('mixtape')}>
            play your song <span>♫</span>
          </button>
          <p className="birthday-signoff">With all the love in this little corner,<br /><strong>your secret keeper ♡</strong></p>
        </div>
      </dialog>

    </div>
          </div>
          {!websiteWindow.maximized && (
            <div
              className="desktop-window-resize"
              onPointerDown={(event) => startDesktopWindowResize(event, 'website')}
              aria-hidden="true"
            />
          )}
        </section>
      )}

      {utilityWindows.map((app) => (
        <section
          className={`desktop-window desktop-window--${app.id}${app.maximized ? ' is-maximized' : ''}${app.minimized ? ' is-minimized' : ''}${app.closing ? ' is-closing' : ''}`}
          key={app.id}
          style={{
            zIndex: app.zIndex,
            ...(app.maximized ? {} : {
              left: app.x === null ? undefined : `${app.x}px`,
              top: app.y === null ? undefined : `${app.y}px`,
              width: app.width === null ? undefined : `${app.width}px`,
              height: app.height === null ? undefined : `${app.height}px`,
            }),
          }}
          aria-labelledby={`desktop-window-title-${app.id}`}
          onPointerDown={() => focusDesktopWindow(app.id)}
        >
          <header
            className="desktop-window-titlebar"
            onPointerDown={(event) => startDesktopWindowDrag(event, app.id)}
          >
            <span className="desktop-window-app-icon"><DesktopPixelIcon appId={app.iconId || app.id} /></span>
            <strong id={`desktop-window-title-${app.id}`}>{app.title}</strong>
            <div className="desktop-window-controls">
              <button type="button" aria-label={`Minimize ${app.title}`} onClick={() => minimizeDesktopWindow(app.id)}>−</button>
              <button
                type="button"
                aria-label={app.maximized ? `Restore ${app.title}` : `Maximize ${app.title}`}
                onClick={() => toggleMaximizeDesktopWindow(app.id)}
              >{app.maximized ? '❐' : '□'}</button>
              <button type="button" aria-label={`Close ${app.title}`} onClick={() => closeDesktopWindow(app.id)}>×</button>
            </div>
          </header>
          <div className="desktop-window-content desktop-window-content--utility">
            {renderUtilityWindowContent(app.id, app)}
          </div>
          {!app.maximized && (
            <div
              className="desktop-window-resize"
              onPointerDown={(event) => startDesktopWindowResize(event, app.id)}
              aria-hidden="true"
            />
          )}
        </section>
      ))}

      <footer className="desktop-taskbar" aria-label="Desktop taskbar">
        <button
          type="button"
          className={`desktop-start-button${startMenuOpen ? ' is-open' : ''}`}
          aria-expanded={startMenuOpen}
          aria-controls="desktop-start-menu"
          onClick={(event) => {
            event.stopPropagation();
            setStartMenuOpen((isOpen) => !isOpen);
            setDesktopContextMenu(null);
          }}
        >
          <DesktopPixelIcon appId="start" /> Start
        </button>
        <div className="desktop-taskbar-divider" aria-hidden="true" />
        <div className="desktop-taskbar-apps" role="group" aria-label="Open applications">
          {websiteWindow.open && (
            <button
              type="button"
              className={`desktop-taskbar-app${activeWindowId === 'website' && !websiteWindow.minimized ? ' is-active' : ''}`}
              aria-pressed={activeWindowId === 'website' && !websiteWindow.minimized}
              onClick={() => toggleTaskbarWindow('website')}
            >
              <DesktopPixelIcon appId={websiteTaskbarApp.id} /> {websiteTaskbarApp.label}
            </button>
          )}
          {utilityWindows.map((app) => (
            <button
              type="button"
              className={`desktop-taskbar-app${activeWindowId === app.id && !app.minimized ? ' is-active' : ''}`}
              key={app.id}
              aria-pressed={activeWindowId === app.id && !app.minimized}
              onClick={() => toggleTaskbarWindow(app.id)}
            >
              <DesktopPixelIcon appId={app.iconId || app.id} /> {app.title}
            </button>
          ))}
        </div>
        <div className="desktop-system-tray">
          <span aria-hidden="true">♫</span>
          <time dateTime={desktopClock.toISOString()}>
            {desktopClock.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}
          </time>
        </div>
      </footer>

      {startMenuOpen && (
        <div
          className="desktop-start-menu"
          id="desktop-start-menu"
          onClick={(event) => event.stopPropagation()}
        >
          <div className="desktop-start-brand">
            <span>YASHI<span>.exe</span></span>
            <small>Y2K EDITION</small>
          </div>
          <div className="desktop-start-content">
            <p>♡ Your little world</p>
            {desktopPageApps.map((app) => (
              <button key={app.id} type="button" onClick={() => openUtilityWindow(`page-${app.id}`)}>
                <DesktopPixelIcon appId={app.id} />{pageLabels[app.page]}
              </button>
            ))}
            <div className="desktop-start-rule" />
            {desktopUtilityApps.map((app) => (
              <button key={app.id} type="button" onClick={() => openUtilityWindow(app.id)}>
                <DesktopPixelIcon appId={app.id} />{app.label}
              </button>
            ))}
            <div className="desktop-start-rule" />
            <button type="button" onClick={() => setStartMenuOpen(false)}>
              <span aria-hidden="true">♡</span>Close Start menu
            </button>
          </div>
        </div>
      )}

      {desktopContextMenu && (
        <div
          className="desktop-context-menu"
          role="menu"
          style={{ left: `${desktopContextMenu.x}px`, top: `${desktopContextMenu.y}px` }}
          onClick={(event) => event.stopPropagation()}
        >
          <button type="button" role="menuitem" onClick={() => openWebsiteWindow(currentPage)}>Open YASHI.exe</button>
          <button type="button" role="menuitem" onClick={() => openUtilityWindow('computer')}>Open My Computer</button>
          <button type="button" role="menuitem" onClick={() => openUtilityWindow('personalize')}>Personalize desktop</button>
          <div className="desktop-start-rule" />
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setSelectedDesktopIcon('');
              setDesktopContextMenu(null);
            }}
          >Refresh desktop</button>
        </div>
      )}
    </div>
  );
}

export default App;
