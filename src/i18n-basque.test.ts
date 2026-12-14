import { describe, expect, it } from 'vitest';
import { t, dockOptionText, optionText } from './i18n';
import { et, editorLanguage } from './i18n/editor';

describe('Basque translations', () => {
  it('uses Basque in the card, editor and option labels', () => {
    expect(t('eu', 'status')).toBe('Egoera');
    expect(et('eu', 'title')).toBe('Roborock xurgagailuaren mapa-txartela');
    expect(dockOptionText('eu', 'smart')).toBe('Adimenduna');
    expect(optionText('eu', 'pure_water_flow_middle')).toBe('Ertaina');
    expect(editorLanguage({ locale: { language: 'eu-ES' } })).toBe('eu');
  });
});
