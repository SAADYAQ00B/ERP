using backend.Models;
using Microsoft.EntityFrameworkCore;

namespace backend.Data
{
	public class appDb : DbContext
	{
	public appDb(DbContextOptions<appDb> options) :base(options) { }
		public DbSet<Auth> Auths { get; set; }
		protected override void OnModelCreating(ModelBuilder modelBuilder)
		{
			modelBuilder.Entity<Auth>()
				.HasIndex(u => u.UserName)
				.IsUnique();


			modelBuilder.Entity<SaleItem>()
				.HasOne(s => s.ProductItem).WithMany()
				.HasForeignKey(s => s.ProductItemId)
				.OnDelete(DeleteBehavior.Restrict);

			modelBuilder.Entity<FabricIssue>()
				.HasOne(x => x.FabricPurchaseItem).WithMany()
				.HasForeignKey(x => x.FabricPurchaseItemId)
				.OnDelete(DeleteBehavior.Restrict);

			modelBuilder.Entity<FabricReturn>()
				.HasOne(x => x.FabricPurchaseItem).WithMany()
				.HasForeignKey(x => x.FabricPurchaseItemId)
				.OnDelete(DeleteBehavior.Restrict);
		}



		public DbSet<Supplier> Suppliers { get; set; }
		public DbSet<FabricSupplier> FabricSupplier { get; set; }
	public DbSet<Parties> Parties { get; set; }
	public DbSet<uom> uom { get; set; }
	public DbSet<FabricPurchase> FabricPurchases { get; set; }
	public DbSet<FabricPurchaseItem> FabricPurchaseItems { get; set; }
	public DbSet<Product> Products { get; set; }
	public DbSet<ProductItem> ProductItems { get; set; }
		public DbSet<FabricIssue> FabricIssues { get; set; }
		public DbSet<FabricReturn> FabricReturns { get; set; }
		public DbSet<Sale> Sales { get; set; }
	public DbSet<SaleItem> SaleItems { get; set; }
	public DbSet<Payment> Payments{ get; set; }
	public DbSet<Expense> Expenses { get; set; }

	}
}
