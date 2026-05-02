import type { FileType, MockDriveResult } from "../types";

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const createMockDriveFile = async (name: string, type: FileType): Promise<MockDriveResult> => {
  await delay(300);

  return {
    id: `mock-${type}-${Date.now()}`,
    name,
    type,
    webViewLink: null
  };
};

export const createGoogleDoc = async (name: string) => {
  // TODO: Add OAuth flow and Google Drive API integration for Docs creation.
  return createMockDriveFile(name, "doc");
};

export const createGoogleSheet = async (name: string) => {
  // TODO: Add OAuth flow and Google Drive API integration for Sheets creation.
  return createMockDriveFile(name, "sheet");
};

export const createGoogleSlide = async (name: string) => {
  // TODO: Add OAuth flow and Google Drive API integration for Slides creation.
  return createMockDriveFile(name, "slide");
};

export const createGoogleFolder = async (name: string) => {
  // TODO: Add OAuth flow and Google Drive API integration for folder creation.
  return createMockDriveFile(name, "folder");
};

export const deleteGoogleDriveFile = async (fileId: string) => {
  await delay(200);
  // TODO: Add OAuth flow and Google Drive API integration for file deletion.
  return {
    success: true,
    fileId
  };
};
