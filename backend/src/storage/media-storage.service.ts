import { BadRequestException, Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { v2 as cloudinary } from 'cloudinary';
import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { extname, join } from 'node:path';

type UploadedImage = {
  buffer: Buffer;
  mimetype: string;
  originalname: string;
};

/** Guarda medios en Cloudinary en producción y en uploads local durante desarrollo. */
@Injectable()
export class MediaStorageService {
  private readonly cloudinaryEnabled: boolean;
  private readonly production: boolean;
  private readonly cloudinaryCredentials: { cloudName: string; apiKey: string; apiSecret: string } | null;

  constructor(config: ConfigService) {
    const cloudinaryUrl = config.get<string>('CLOUDINARY_URL')?.trim();
    const cloudName = config.get<string>('CLOUDINARY_CLOUD_NAME')?.trim();
    const apiKey = config.get<string>('CLOUDINARY_API_KEY')?.trim();
    const apiSecret = config.get<string>('CLOUDINARY_API_SECRET')?.trim();
    const configuredValues = [cloudName, apiKey, apiSecret].filter(Boolean).length;
    let credentials: { cloudName: string; apiKey: string; apiSecret: string } | null = null;

    if (cloudinaryUrl) {
      try {
        const parsedUrl = new URL(cloudinaryUrl);
        const parsedCredentials = {
          cloudName: decodeURIComponent(parsedUrl.hostname),
          apiKey: decodeURIComponent(parsedUrl.username),
          apiSecret: decodeURIComponent(parsedUrl.password),
        };
        if (parsedUrl.protocol !== 'cloudinary:' || !parsedCredentials.cloudName || !parsedCredentials.apiKey || !parsedCredentials.apiSecret) {
          throw new Error();
        }
        credentials = parsedCredentials;
      } catch {
        throw new Error('CLOUDINARY_URL debe contener credenciales Cloudinary válidas.');
      }
    } else if (configuredValues > 0 && configuredValues < 3) {
      throw new Error('Configura CLOUDINARY_URL o las tres variables CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY y CLOUDINARY_API_SECRET.');
    } else if (cloudName && apiKey && apiSecret) {
      credentials = { cloudName, apiKey, apiSecret };
    }

    this.cloudinaryEnabled = Boolean(credentials);
    this.production = config.get<string>('NODE_ENV') === 'production';
    this.cloudinaryCredentials = credentials;

    if (credentials) {
      cloudinary.config({
        cloud_name: credentials.cloudName,
        api_key: credentials.apiKey,
        api_secret: credentials.apiSecret,
        secure: true,
      });
    }
  }

  /** Devuelve una URL HTTPS permanente o una ruta local para desarrollo. */
  async saveImage(file: UploadedImage, folder: string): Promise<string> {
    if (!file?.buffer?.length) throw new BadRequestException('El archivo recibido no contiene una imagen.');

    const safeFolder = this.normalizeFolder(folder);
    if (this.cloudinaryEnabled) {
      const uploaded = await cloudinary.uploader.upload(
        `data:${file.mimetype};base64,${file.buffer.toString('base64')}`,
        { folder: `qpons/${safeFolder}`, resource_type: 'image' },
      );
      return uploaded.secure_url;
    }

    if (this.production) {
      throw new ServiceUnavailableException('Almacenamiento de medios sin configurar en el backend: define CLOUDINARY_URL o las tres variables CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY y CLOUDINARY_API_SECRET.');
    }

    return this.saveLocally(file, safeFolder);
  }

  /** Firma una carga directa para que archivos grandes no pasen por la función de Vercel. */
  createSignedUpload(userId: number | string, resourceType: 'image' | 'video') {
    if (!this.cloudinaryCredentials) {
      throw new ServiceUnavailableException('Almacenamiento de medios sin configurar en el backend: define CLOUDINARY_URL o las tres variables CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY y CLOUDINARY_API_SECRET.');
    }

    const folder = this.normalizeFolder(`business/${userId}`);
    const timestamp = Math.floor(Date.now() / 1000);
    const signature = cloudinary.utils.api_sign_request(
      { folder, timestamp },
      this.cloudinaryCredentials.apiSecret,
    );

    // La clave API es pública en Cloudinary; el secreto nunca sale del backend.
    return {
      cloudName: this.cloudinaryCredentials.cloudName,
      apiKey: this.cloudinaryCredentials.apiKey,
      folder,
      timestamp,
      signature,
      resourceType,
    };
  }

  private async saveLocally(file: UploadedImage, folder: string) {
    const extension = extname(file.originalname).toLowerCase().replace(/[^.a-z0-9]/g, '').slice(0, 8) || '.jpg';
    const filename = `${randomUUID()}${extension}`;
    const destination = join(process.cwd(), 'uploads', folder);

    await mkdir(destination, { recursive: true });
    await writeFile(join(destination, filename), file.buffer);

    return `/uploads/${folder}/${filename}`;
  }

  private normalizeFolder(folder: string) {
    const segments = folder
      .split('/')
      .map((segment) => segment.replace(/[^a-z0-9_-]/gi, ''))
      .filter(Boolean);

    if (segments.length === 0) throw new BadRequestException('La carpeta de almacenamiento no es válida.');
    return segments.join('/');
  }
}
