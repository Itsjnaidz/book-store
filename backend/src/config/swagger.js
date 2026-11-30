const { globSync } = require("glob");
const path = require("path");
const swaggerJsdoc = require("swagger-jsdoc");

const options = {
  definition: {
    openapi: "3.0.3",
    info: {
      title: "Book E-commerce Store API",
      version: "1.0.0",
      description:
        "API documentation for the Book E-commerce Store backend.",
    },
    servers: [
      {
        url: "http://localhost:5000/api/v1",
        description: "Local development server",
      },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: "http",
          scheme: "bearer",
          bearerFormat: "JWT",
          description: "Enter your JWT access token.",
        },
      },
    },
  },
  apis: [
  ...globSync("src/routes/*.js", {
    cwd: process.cwd(),
    absolute: true,
  }),
  path.join(__dirname, "../app.js"),
],
};

const swaggerSpec = swaggerJsdoc(options);

module.exports = swaggerSpec;