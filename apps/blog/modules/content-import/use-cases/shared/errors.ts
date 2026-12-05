export class UseCaseError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = this.constructor.name;
  }
}

interface ImageIssue {
  item: string;
  field: string;
}

export class MissingImagesError extends UseCaseError {
  constructor(public readonly issues: ImageIssue[]) {
    super('One or more required images are missing');
  }
}

export class ImageUploadFailedError extends UseCaseError {
  constructor(public readonly issues: ImageIssue[]) {
    super('One or more image uploads failed');
  }
}

export class ImportDeadlineError extends UseCaseError {
  constructor(
    public readonly remainingCount?: number,
    options?: ErrorOptions
  ) {
    super('Content import exceeded its time budget', options);
  }
}

export class ImportBusyError extends UseCaseError {
  constructor() {
    super('Another content import is in progress');
  }
}
