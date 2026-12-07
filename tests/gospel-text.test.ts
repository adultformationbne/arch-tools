import { describe, it, expect } from 'vitest';
import { gospelKey, isPublishableGospelText } from '$lib/server/gospel-text';

describe('gospelKey', () => {
	it('gives spelling variants of one reference the same key', () => {
		const same = (a: string, b: string) => expect(gospelKey(a)).toBe(gospelKey(b));

		same('Luke 7:36 – 8:3', 'Luke 7:36-8:3'); // en dash with spaces
		same('Luke 9:1‐6', 'Luke 9:1-6'); // U+2010 hyphen, as in older posts
		same('John 1:6-8.19-28', 'John 1:6-8, 19-28'); // lectionary dot groups
		same('Mt 11:28-30', 'Matthew 11:28-30'); // abbreviated book
		same('matthew 11:28-30 ', 'Matthew 11:28-30');
	});

	it('keeps different passages apart', () => {
		expect(gospelKey('Matthew 11:28-30')).not.toBe(gospelKey('Matthew 11:25-30'));
		expect(gospelKey('John 1:1-18')).not.toBe(gospelKey('1 John 1:1-18'));
	});
});

describe('isPublishableGospelText', () => {
	it('accepts gospel prose', () => {
		expect(
			isPublishableGospelText(
				'Come to me, all you that are weary and are carrying heavy burdens, and I will give you rest.'
			)
		).toBe(true);
	});

	it('rejects markup, stylesheets, script and fragments', () => {
		expect(isPublishableGospelText('<p>Come to me, all you that are weary and are carrying</p>')).toBe(false);
		expect(isPublishableGospelText('/* Paragraphs */ .scripture-content p { margin: 0 0 18px 0; }')).toBe(false);
		expect(isPublishableGospelText('return nd(); function overlib() and some more words here')).toBe(false);
		expect(isPublishableGospelText('The Shorter Ending of Mark')).toBe(false);
	});
});
