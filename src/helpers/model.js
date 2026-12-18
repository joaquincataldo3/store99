import db from "../database/models/index.js";
import { getCloudinaryUrl } from "./cloudinary.js";
import { formatName } from "./seo.js";
import { formatSizes } from "./size.js";

const { Model, ModelCategory, Brand, File, Category, Stock, Sequelize } = db;

export const findAllModelsByCategory = async (categoryId) => {
  return await ModelCategory.findAll({
    where: { category_id: categoryId },
    include: [
            {
                association: 'model',
                where: { available_for_order: 1 },
                include: [
                { association: 'brand' },
                { association: 'files' }
                ]
            },
            {
                association: 'category'
            }
    ],
    order: [['model_id', 'DESC']]
  });
};

export const findModelByNameAndColor = async (name, color) => {
    try {
        if(!name || !color) return undefined;

        const model = await Model.findOne({
            where: {
                name, 
                color
            }
        })

        return model;
    } catch (error) {
        console.log('error finding model by name and color');
        console.log(error);
        return undefined;
    }
    
}

export const findModelById = async (shoeId) => {
    try {
        if (!shoeId || isNaN(Number(shoeId))) return undefined;
        const shoe = await Model.findByPk(shoeId, {
                include: [
            {
                association: 'brand',
            },
            {
                association: 'categories'
            },
            {
                association: 'stocks'
            },
            {
                association: 'files'
            }
    ]
        });
        return shoe;
    } catch (error) {
        console.log('error finding model by id');
        console.log(error);
        return undefined;
    }
}


export const insertModelInDb = async (modelToInsert, options = {}) => {
    try {
        const {name, color, brandId, categoryId, available_for_order} = modelToInsert;

        const newModel = await Model.create({
            name,
            color,
            brand_id: brandId,
            category_id: categoryId,
            available_for_order: available_for_order !== undefined ? Number(available_for_order) : 1
        }, options)
        return newModel;
    } catch (error) {
        console.log('error inserting model in db');
        console.log(error);
        return undefined;
    }
}

export const deleteModelById = async (shoeId) => {
    try {
        await Stock.destroy({
            where: {
                model_id: shoeId
            }
        })
        await ModelCategory.destroy({
            where: {
                model_id: shoeId
            }
        })
        await Model.destroy({
            where: {
                id: shoeId
            }
        })
    } catch (error) {
        console.log('error deleting model by id');
        console.log(error);
        return false;
    }
}

export const findLatest = async (limit = 3) => {
    try {
    const shoes = await Model.findAll({
      // Sin encargue ni stock el modelo está oculto
      where: {
        [Sequelize.Op.or]: [
          { available_for_order: 1 },
          { id: { [Sequelize.Op.in]: Sequelize.literal(`(SELECT model_id FROM ${Stock.getTableName()})`) } }
        ]
      },
      limit,
      order: [['id', 'DESC']], // usa el autoincremental para simular "últimos"
      include: [
        { association: 'brand' },
        { association: 'categories' },
        { association: 'stocks' },
        { association: 'files' }
      ]
    });
    return shoes;
  } catch (error) {
    console.log('error finding latest models');
    console.log(error);
    return [];
  }
}

export const formatColor = (color) => formatName(color).replace(/\s*\/\s*/g, ' / ');

// Datos que necesita una tarjeta
export const getModelCard = (model) => {
  const file = model.files?.find(f => f.main_file) || model.files?.[0];
  return {
    id: model.id,
    name: formatName(model.name),
    color: formatColor(model.color),
    image: file && getCloudinaryUrl(file.regular_filename, { thumb: true, square: true })
  };
}

// Tarjetas de encargue, con la marca para poder filtrar
export const getOrderCards = (models) =>
  models.map(model => ({ ...getModelCard(model), brand: formatName(model.brand?.name || '') }));

// Tarjetas de stock: una por modelo, con todos sus talles. Primero los modelos más nuevos
export const getStockCards = (stockItems) => {
  const models = new Map();
  stockItems.forEach(({ model, size }) => {
    if (!model || !size) return;
    if (!models.has(model.id)) models.set(model.id, { model, sizes: [] });
    models.get(model.id).sizes.push(size);
  });

  return [...models.values()]
    .sort((a, b) => b.model.id - a.model.id)
    .map(({ model, sizes }) => ({ ...getModelCard(model), sizes: formatSizes(sizes) }));
}