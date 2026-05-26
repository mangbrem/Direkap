export const driveBackupService = {
  async getAppDataFolder(token: string): Promise<string | null> {
    const query = encodeURIComponent("name='direkapin_backup.json'");
    const res = await fetch(`https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=${query}`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    if (!res.ok) throw new Error('Failed to access Google Drive AppData');
    const data = await res.json();
    return data.files && data.files.length > 0 ? data.files[0].id : null;
  },

  async uploadBackup(token: string, stateData: any) {
    const existingId = await this.getAppDataFolder(token);
    const boundary = 'foo_bar_baz';
    const metadata: any = {
      name: 'direkapin_backup.json',
      mimeType: 'application/json'
    };
    
    if (!existingId) {
      metadata.parents = ['appDataFolder'];
    }

    const multipartRequestBody =
      `--${boundary}\r\n` +
      `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
      `${JSON.stringify(metadata)}\r\n` +
      `--${boundary}\r\n` +
      `Content-Type: application/json\r\n\r\n` +
      `${JSON.stringify(stateData)}\r\n` +
      `--${boundary}--`;

    let url = existingId 
      ? `https://www.googleapis.com/upload/drive/v3/files/${existingId}?uploadType=multipart`
      : `https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart`;
    
    // For AppData folder operations, it's often helpful to include the spaces parameter
    if (!existingId) {
      url += '&spaces=appDataFolder';
    }
      
    const method = existingId ? 'PATCH' : 'POST';

    const res = await fetch(url, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': `multipart/related; boundary=${boundary}`
      },
      body: multipartRequestBody
    });

    if (!res.ok) {
      const errorData = await res.json().catch(() => ({}));
      console.error('Drive upload failed:', errorData);
      const details = errorData.error?.message || res.statusText || 'Unknown error';
      throw new Error(`Failed to upload backup to Google Drive: ${res.status} (${details})`);
    }
    return await res.json();
  },

  async downloadBackup(token: string) {
    const fileId = await this.getAppDataFolder(token);
    if (!fileId) return null;

    const res = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`, {
      headers: { Authorization: `Bearer ${token}` }
    });

    if (!res.ok) throw new Error('Failed to download backup from Google Drive');
    return await res.json();
  }
};
