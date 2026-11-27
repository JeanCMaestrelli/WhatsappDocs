using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace WhatsappDocsAPI.Migrations
{
    /// <inheritdoc />
    public partial class uniqindexcelular : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "ix_pessoacelulares_celular",
                table: "pessoacelulares");

            migrationBuilder.CreateIndex(
                name: "ix_pessoacelulares_celular",
                table: "pessoacelulares",
                column: "celular",
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "ix_pessoacelulares_celular",
                table: "pessoacelulares");

            migrationBuilder.CreateIndex(
                name: "ix_pessoacelulares_celular",
                table: "pessoacelulares",
                column: "celular");
        }
    }
}
