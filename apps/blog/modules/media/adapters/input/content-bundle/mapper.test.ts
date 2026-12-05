import { assert, describe, expect, it } from 'vitest';
import { toMediaOutput } from '../../../use-cases/shared';
import { bundleMediaItems } from '../../shared/testing/bundleFixtures';
import { contentBundleToMedia } from './mapper';

describe('contentBundleToMedia', () => {
  it('maps an image with a file source and a video with a URL source', () => {
    const sut = contentBundleToMedia;

    const result = sut(bundleMediaItems);

    assert(result.success);
    expect(result.media.map(toMediaOutput)).toEqual([
      {
        id: '550e8400-e29b-41d4-a716-446655440101',
        type: 'IMAGE',
        name: 'Sample image',
        sourceFile: 'https://example.com/image.png',
        sourceUrl: null,
        targetUrl: null,
        width: 640,
        height: 480,
        extension: 'png',
        effectiveSource: 'https://example.com/image.png',
      },
      {
        id: '550e8400-e29b-41d4-a716-446655440102',
        type: 'VIDEO',
        name: 'Sample video',
        sourceFile: null,
        sourceUrl: 'https://example.com/video.mp4',
        targetUrl: 'https://example.com/video',
        width: 1920,
        height: 1080,
        extension: 'mp4',
        effectiveSource: 'https://example.com/video.mp4',
      },
    ]);
  });

  it('reports domain violations for each invalid media item', () => {
    const sut = contentBundleToMedia;
    const items = [
      { ...bundleMediaItems[0], name: ' ' },
      { ...bundleMediaItems[1], name: 'a'.repeat(201) },
    ];

    const result = sut(items);

    expect(result).toEqual({
      success: false,
      issues: [
        {
          item: 'media/550e8400-e29b-41d4-a716-446655440101',
          field: '',
          message: 'MediaName cannot be empty',
        },
        {
          item: 'media/550e8400-e29b-41d4-a716-446655440102',
          field: '',
          message: 'MediaName cannot exceed 200 characters',
        },
      ],
    });
  });
});
