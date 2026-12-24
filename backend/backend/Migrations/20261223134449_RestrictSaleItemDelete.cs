using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace backend.Migrations
{
    /// <inheritdoc />
    public partial class RestrictSaleItemDelete : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_SaleItems_FabricPurchaseItems_FabricPurchaseItemId",
                table: "SaleItems");

            migrationBuilder.AddForeignKey(
                name: "FK_SaleItems_FabricPurchaseItems_FabricPurchaseItemId",
                table: "SaleItems",
                column: "FabricPurchaseItemId",
                principalTable: "FabricPurchaseItems",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_SaleItems_FabricPurchaseItems_FabricPurchaseItemId",
                table: "SaleItems");

            migrationBuilder.AddForeignKey(
                name: "FK_SaleItems_FabricPurchaseItems_FabricPurchaseItemId",
                table: "SaleItems",
                column: "FabricPurchaseItemId",
                principalTable: "FabricPurchaseItems",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);
        }
    }
}
