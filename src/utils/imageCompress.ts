export async function compressImageFile(
  file: File,
  maxBytes = 240 * 1024
): Promise<{ dataUrl: string; sizeKb: number }> {
  const imageUrl = URL.createObjectURL(file);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('No se pudo leer la imagen.'));
      el.src = imageUrl;
    });

    const maxDim = 960;
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
    let width = Math.max(1, Math.round(img.width * scale));
    let height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Tu navegador no permite comprimir imágenes con Canvas.');
    }

    let dataUrl = '';
    let quality = 0.86;

    for (let attempt = 0; attempt < 6; attempt++) {
      canvas.width = width;
      canvas.height = height;
      ctx.fillStyle = '#FBF8F3';
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);

      dataUrl = canvas.toDataURL('image/jpeg', quality);
      const estimatedBytes = Math.ceil((dataUrl.length * 3) / 4);
      if (estimatedBytes <= maxBytes) {
        return {
          dataUrl,
          sizeKb: Math.max(1, Math.round(estimatedBytes / 1024)),
        };
      }

      if (quality > 0.52) {
        quality -= 0.14;
      } else {
        width = Math.max(360, Math.round(width * 0.78));
        height = Math.max(270, Math.round(height * 0.78));
      }
    }

    const finalBytes = Math.ceil((dataUrl.length * 3) / 4);
    return {
      dataUrl,
      sizeKb: Math.max(1, Math.round(finalBytes / 1024)),
    };
  } finally {
    URL.revokeObjectURL(imageUrl);
  }
}
