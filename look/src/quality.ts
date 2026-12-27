/** Kwaliteitsstanden. 'low' is bedoeld voor laptops zonder losse videokaart en telefoons. */
export type QualityName = 'high' | 'medium' | 'low';

export interface Quality {
  name: QualityName;
  maxPixelRatio: number;
  /** Bloom en nabewerking via een composer; uit = rechtstreeks naar het scherm. */
  post: boolean;
  msaa: number;
  shadowMapSize: number;
  /** Halve breedte (m) van het vlak rond de speler dat schaduw krijgt. */
  shadowRadius: number;
  /** Resolutie van de ijsspiegeling t.o.v. het scherm; 0 = alleen omgevingskaart. */
  reflectionScale: number;
  /** Verste afstand (m) die in de spiegeling wordt getekend. */
  reflectionFar: number;
  snowflakes: number;
  /** 0..1, bepaalt o.a. takken per boom en segmenten van personen. */
  detail: number;
}

export const QUALITY: Record<QualityName, Quality> = {
  high: { name: 'high', maxPixelRatio: 1.75, post: true, msaa: 4, shadowMapSize: 2048, shadowRadius: 70, reflectionScale: 0.6, reflectionFar: 420, snowflakes: 5000, detail: 1 },
  medium: { name: 'medium', maxPixelRatio: 1.25, post: true, msaa: 2, shadowMapSize: 1536, shadowRadius: 50, reflectionScale: 0.35, reflectionFar: 150, snowflakes: 2500, detail: 0.6 },
  low: { name: 'low', maxPixelRatio: 1, post: false, msaa: 0, shadowMapSize: 1024, shadowRadius: 35, reflectionScale: 0, reflectionFar: 0, snowflakes: 900, detail: 0.35 },
};
