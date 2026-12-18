import db from "../database/models/index.js";
const { Stock, Sequelize, sequelize } = db;

export const findStockByModel = async (modelId) => {
    return await Stock.findAll({
        where: {
            model_id: modelId
        },
        include: [
        {
            association: 'size' 
        },
        {
            association: 'model',
            include: [
            { association: 'files' },
            { association: 'categories' },
            { association: 'brand' }
            ]
        }
        ],
        order: [[Sequelize.col('size.us_size'), 'DESC']]
    });
}

export const findAll = async () => {
    return await Stock.findAll({
        include: [
        {
            association: 'size'
        },
        {
            association: 'model',
            include: [
            { association: 'files' },
            { association: 'categories' },
            { association: 'brand' }
            ]
        }
        ],
        order: [[Sequelize.col('size.us_size'), 'DESC']]
    });
}

export const syncStockSizes = async (modelId, newSizeIds, options = {}) => {
    // Sin transacción propia se abre una: o se guardan todos los talles o ninguno
    if (!options.transaction) {
        return await sequelize.transaction(transaction =>
            syncStockSizes(modelId, newSizeIds, { ...options, transaction })
        );
    }

    // Los formularios mandan los ids como texto y la base los devuelve como número
    const sizeIds = [...new Set(newSizeIds.map(Number))];

    const currentStock = await Stock.findAll({
        where: { model_id: modelId },
        raw: true,
        transaction: options.transaction,
    });

    const currentSizeIds = currentStock.map(s => s.size_id);

    const toInsert = sizeIds.filter(id => !currentSizeIds.includes(id));
    const toDelete = currentSizeIds.filter(id => !sizeIds.includes(id));

    if (toDelete.length > 0) {
        await Stock.destroy({
            where: {
                model_id: modelId,
                size_id: toDelete
            },
            transaction: options.transaction,
        });
    }

    for (const sizeId of toInsert) {
        await Stock.create({ model_id: modelId, size_id: sizeId }, options);
    }

    return { inserted: toInsert, deleted: toDelete };
};
