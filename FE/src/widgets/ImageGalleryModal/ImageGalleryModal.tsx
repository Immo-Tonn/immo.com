import React, { useEffect, useRef } from 'react';
import styles from './ImageGalleryModal.module.css';
import { Image, Video } from '@shared/types/propertyTypes';
import Button from '@shared/ui/Button/Button';

interface ImageGalleryModalProps {
  images: (Image | Video)[];
  currentIndex: number;
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSelect: (index: number) => void;
}

const isVideo = (item: Image | Video): item is Video => {
  return 'thumbnailUrl' in item;
};

// Минимальный горизонтальный путь пальца, чтобы жест считался перелистыванием
const SWIPE_THRESHOLD = 45;

const ImageGalleryModal: React.FC<ImageGalleryModalProps> = ({
  images,
  currentIndex,
  onClose,
  onPrev,
  onNext,
  onSelect,
}) => {
  const rowRef = useRef<HTMLDivElement>(null);
  const touchStart = useRef<{ x: number; y: number } | null>(null);

  // Активная миниатюра — по центру ленты (scrollTo не двигает саму страницу)
  useEffect(() => {
    const row = rowRef.current;
    const thumb = row?.children[currentIndex];
    if (!row || !thumb) return;
    const rowBox = row.getBoundingClientRect();
    const box = thumb.getBoundingClientRect();
    row.scrollTo({
      left: row.scrollLeft + box.left - rowBox.left - (rowBox.width - box.width) / 2,
      behavior: 'smooth',
    });
  }, [currentIndex]);

  const currentItem = images[currentIndex];
  if (!currentItem) return null;

  const handleTouchStart = (e: React.TouchEvent) => {
    // два пальца (масштабирование) и увеличенный экран — не перелистывание
    const zoomed = (window.visualViewport?.scale ?? 1) > 1.01;
    touchStart.current =
      e.touches.length === 1 && !zoomed
        ? { x: e.touches[0].clientX, y: e.touches[0].clientY }
        : null;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    const start = touchStart.current;
    touchStart.current = null;
    if (!start || images.length < 2) return;
    const dx = e.changedTouches[0].clientX - start.x;
    const dy = e.changedTouches[0].clientY - start.y;
    if (Math.abs(dx) < SWIPE_THRESHOLD || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    if (dx < 0) onNext();
    else onPrev();
  };

  const handleBackdropClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.target === e.currentTarget) {
      onClose();
    }
  };

  return (
    <div
      className={styles.videoModal}
      onClick={handleBackdropClick}
      data-lightbox
    >
      <div
        className={styles.videoWrapper}
        onTouchStart={handleTouchStart}
        onTouchMove={e => {
          if (e.touches.length > 1) touchStart.current = null;
        }}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={() => (touchStart.current = null)}
      >
        <button className={styles.closeButton} onClick={onClose}>
        ×
        </button>
        {isVideo(currentItem) ? (
          <iframe
            key={currentItem.url}
            src={currentItem.url}
            title={currentItem.title || 'Video'}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            className={styles.mediaContent}
          />
        ) : (
          <img
            src={currentItem.url}
            alt={`Image ${currentIndex + 1}`}
            className={styles.mediaContent}
          />
        )}
      </div>
      <div
        className={styles.thumbnailRow}
        ref={rowRef}
        onClick={handleBackdropClick}
      >
        {images.map((item: Image | Video, index) => {
          const active = index === currentIndex;
          const key = (item as any)._id ?? item.url ?? `media-${index}`;

          return (
            <div
              key={key}
              className={`${styles.thumbnail} ${active ? styles.active : ''}`}
              onClick={() => onSelect(index)}
            >
              <img
                src={isVideo(item) ? item.thumbnailUrl : item.url}
                alt={
                  isVideo(item)
                    ? item.title || 'Video preview'
                    : `Thumb ${index + 1}`
                }
                className={styles.thumbnailImage}
              />
              {isVideo(item) && <div className={styles.playIconThumb}>▶</div>}
            </div>
          );
        })}
      </div>

      <Button
        initialText="‹"
        clickedText="‹"
        className={styles.prevButton}
        onClick={onPrev}
      />
      <Button
        initialText="›"
        clickedText="›"
        className={styles.nextButton}
        onClick={onNext}
      />
    </div>
  );
};

export default ImageGalleryModal;
