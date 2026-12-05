export interface FileOwnedImageIdSource {
  fetchFileOwnedImageIds(): Promise<string[]>;
}
