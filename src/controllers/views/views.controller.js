import {
    findAllModelsByCategory, findLatest, findModelById, formatColor, getModelCard, getOrderCards, getStockCards
} from "../../helpers/model.js";
import { findAll as findAllStock } from "../../helpers/stock.js";
import { formatSizes } from "../../helpers/size.js";
import { getFilesFromDbByShoeId } from "../../helpers/file.js";
import { getCloudinaryUrl } from "../../helpers/cloudinary.js";
import { checkIfLogged } from "../../helpers/auth.js";
import { formatName, getModelMeta, pagesMeta } from "../../helpers/seo.js";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PDF_PATH = path.resolve(__dirname, "../../../public/files/forma-comprar.pdf");


const controller = {
    home: async (req, res) => {
        const latest = await findLatest(4);
        return res.render('home', { meta: pagesMeta.home, latest: latest.map(getModelCard) });
    },
    signIn: (req, res) => {
        return res.render('sign-in');
    },
    register: (req, res) => {
        return res.render('register');
    },
    createModel: (req, res) => {
        return res.render('model-form')
    },
    editModel: async (req, res) => {
        const model = await findModelById(req.params.shoeId);
        if (!model) return res.status(404).render('not-found');
        return res.render('model-form', { modelId: model.id });
    },
    modelsList: async (req, res) => {
        if (!['1', '2'].includes(req.query.categoryId)) {
            return res.redirect('/zapatillas-encargue?categoryId=1');
        }
        const isKids = req.query.categoryId === '2';
        const page = { isKids, meta: isKids ? pagesMeta.kidsOrders : pagesMeta.adultOrders };
        try {
            const rows = await findAllModelsByCategory(req.query.categoryId);
            const cards = getOrderCards(rows.map(row => row.model));

            // Marcas con modelos en esta categoría, primero las que más tienen
            const counts = new Map();
            cards.forEach(({ brand }) => brand && counts.set(brand, (counts.get(brand) || 0) + 1));
            const brands = [...counts].sort((a, b) => b[1] - a[1]).map(([name]) => name);

            return res.render('models-list', { ...page, cards, brands });
        } catch (error) {
            console.log('Error al obtener los modelos por encargue:', error);
            return res.status(500).render('models-list', { ...page, cards: [], brands: [], failed: true });
        }
    },
    modelDetail: async (req, res) => {
        try {
            const { shoeId } = req.params;
            const dbModel = await findModelById(shoeId);
            if (!dbModel) {
                return res.status(404).send('Modelo no encontrado');
            }

            const filesFromDb = await getFilesFromDbByShoeId(dbModel.id);

            const photos = filesFromDb.map(file => ({
                url: getCloudinaryUrl(file.regular_filename, { square: true }),
                thumb: getCloudinaryUrl(file.regular_filename, { thumb: true, square: true }),
                main_file: file.main_file
            }));
            photos.sort((a, b) => (b.main_file || 0) - (a.main_file || 0));

            const isLogged = checkIfLogged(req, res);
            const sizes = formatSizes(dbModel.stocks || []);
            const categoryId = dbModel.categories?.some(category => category.id === 1) ? 1 : dbModel.categories?.[0]?.id || 1;
            return res.render('model-detail', {
                model: {
                    id: dbModel.id,
                    name: formatName(dbModel.name),
                    color: formatColor(dbModel.color),
                    brand: formatName(dbModel.brand?.name || ''),
                    categoryId,
                    sizes,
                    photos
                },
                // Vuelve al listado donde está el modelo
                back: sizes.length
                    ? { href: '/zapatillas-stock', label: 'Stock' }
                    : { href: `/zapatillas-encargue?categoryId=${categoryId}`, label: categoryId === 2 ? 'Encargue niño' : 'Encargue adulto' },
                isLogged,
                meta: getModelMeta(dbModel, filesFromDb)
            });
        } catch (error) {
            console.log('Error al obtener el detalle del modelo:', error);
            return res.status(500).send('Error interno del servidor');
        }
    },
    editStock: (req, res) => {
        return res.render('edit-stock')
    },
    modelsStock: async (req, res) => {
        try {
            const stock = await findAllStock();
            const sizes = formatSizes(stock.map(item => item.size).filter(Boolean));
            return res.render('model-stocks', { meta: pagesMeta.stock, cards: getStockCards(stock), sizes });
        } catch (error) {
            console.log('Error al obtener el stock:', error);
            return res.status(500).render('model-stocks', { meta: pagesMeta.stock, cards: [], sizes: [], failed: true });
        }
    },
    formaComprar: (req, res) => {
        // Solo se comparte por link directo: no debe aparecer en buscadores
        res.set('X-Robots-Tag', 'noindex');
        return res.sendFile(PDF_PATH);
    },
    uploadFormaComprar: (req, res) => {
        return res.render('upload-forma-comprar');
    },
    quienesSomos: (req, res) => {
        return res.render('quienes-somos', { meta: pagesMeta.about });
    },
}

export default controller;