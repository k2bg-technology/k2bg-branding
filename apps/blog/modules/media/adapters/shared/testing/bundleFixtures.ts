import type { Media } from 'content-schema';

export const bundleMediaItems: Media[] = [
  {
    id: '550e8400-e29b-41d4-a716-446655440101',
    type: 'IMAGE',
    name: 'Sample image',
    sourceFile: 'https://example.com/image.png',
    width: 640,
    height: 480,
    extension: 'png',
  },
  {
    id: '550e8400-e29b-41d4-a716-446655440102',
    type: 'VIDEO',
    name: 'Sample video',
    sourceUrl: 'https://example.com/video.mp4',
    targetUrl: 'https://example.com/video',
    width: 1920,
    height: 1080,
    extension: 'mp4',
  },
];
