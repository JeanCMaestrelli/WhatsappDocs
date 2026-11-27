using Microsoft.EntityFrameworkCore.Metadata;
using Microsoft.EntityFrameworkCore.Migrations;
using Microsoft.EntityFrameworkCore.Migrations.Operations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Migrations;

namespace WhatsappDocsAPI.Data;

// Somente para provisionamento vazio: os seeds antigos contêm cadastros pessoais.
// As migrations originais e os bancos existentes continuam intactos.
#pragma warning disable EF1001 // Construtor do provider Npgsql 8 usado pelo projeto.
public sealed class SchemaOnlyMigrationsSqlGenerator(
    MigrationsSqlGeneratorDependencies dependencies,
    Npgsql.EntityFrameworkCore.PostgreSQL.Infrastructure.Internal.INpgsqlSingletonOptions options)
    : NpgsqlMigrationsSqlGenerator(dependencies, options)
{
    public override IReadOnlyList<MigrationCommand> Generate(
        IReadOnlyList<MigrationOperation> operations,
        IModel? model = null,
        MigrationsSqlGenerationOptions options = MigrationsSqlGenerationOptions.Default)
    {
        var schemaOperations = operations.Where(operation =>
            operation is not InsertDataOperation and not UpdateDataOperation and not DeleteDataOperation).ToArray();
        return base.Generate(schemaOperations, model, options);
    }
}
#pragma warning restore EF1001
