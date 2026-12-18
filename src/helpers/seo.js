import { getCloudinaryUrl } from "./cloudinary.js";

// Siglas que van en mayúscula aunque no tengan números
const ACRONYMS = new Set(['ja', 'kd', 'mb', 'dlo', 'se', 'lx', 'pe', 'em', 'st', 'wnba', 'asw']);

const ROMAN_NUMERAL = /^(?=[ivx]{2,}$)x{0,3}(ix|iv|v?i{0,3})$/; // IX, XXIV

export const formatName = (text) =>
    text.toLowerCase().replace(/[\p{L}\d]+/gu, (word, offset, full) => {
        const isAfterApostrophe = /['’´]/.test(full[offset - 1] || '');
        if (word.length === 1 && isAfterApostrophe) return word; // women's
        if (ACRONYMS.has(word) || ROMAN_NUMERAL.test(word) || /^\p{L}+\d+$/u.test(word)) return word.toUpperCase(); // JA, KD19
        return word.charAt(0).toUpperCase() + word.slice(1);
    }).replace('Lebron', 'LeBron').replace(/ Of /g, ' of ');

export const pagesMeta = {
    home: {
        title: 'Store99 - Zapatillas de básquet originales en Argentina',
        description: 'Zapatillas de básquet 100% originales traídas desde EEUU. Nike, Adidas, Puma, Anta y más, en stock o por encargue. Envíos a todo el país.',
        path: '/'
    },
    stock: {
        title: 'Stock - Store99',
        description: 'Zapatillas de básquet originales con entrega inmediata. Mirá los modelos disponibles. Envíos a todo el país.',
        path: '/zapatillas-stock'
    },
    adultOrders: {
        title: 'Encargue - Store99',
        description: 'Encargá zapatillas de básquet originales para adultos desde EEUU. Exclusivas, consultar demora. Envíos a todo el país.',
        path: '/zapatillas-encargue?categoryId=1'
    },
    kidsOrders: {
        title: 'Encargue - Store99',
        description: 'Encargá zapatillas de básquet originales para niños desde EEUU. Exclusivas, consultar demora. Envíos a todo el país.',
        path: '/zapatillas-encargue?categoryId=2'
    },
    about: {
        title: 'Quiénes somos - Store99',
        description: 'Somos un negocio familiar con 17 años trayendo zapatillas de básquet originales desde EEUU. Depósitos en Miami y Buenos Aires.',
        path: '/quienes-somos'
    }
};

export const getModelMeta = (model, files) => {
    const name = formatName(model.name);
    const color = formatName(model.color);
    const brand = model.brand?.name || '';
    const fullName = name.toLowerCase().includes(brand.toLowerCase()) ? name : `${brand} ${name}`;

    const availability = [
        model.stocks?.length > 0 && 'Entrega inmediata.',
        model.available_for_order && 'Por encargue, consultar demora.'
    ].filter(Boolean).join(' ');

    const mainFile = files.find(file => file.main_file) || files[0];

    return {
        title: `${name} ${color} - Store99`,
        description: `Zapatillas de básquet ${fullName} ${color}, 100% originales. ${availability} Envíos a todo el país.`.replace(/\s+/g, ' '),
        path: `/modelo/${model.id}`,
        // JPG: es el formato que mejor toman las vistas previas de WhatsApp e Instagram
        image: mainFile && getCloudinaryUrl(mainFile.regular_filename, { thumb: true, format: 'jpg' })
    };
};
