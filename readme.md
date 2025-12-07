# Arduino NESSO N1を使った猫のトラッキング

JAWS UG IoT専門支部でLTしたネタのソース

## Setup

### AWSのリソース

AWSのリソースはCDKを使って構築します。

```bash
cd cdk
cdk bootstrap
cdk deploy
```

cdk デプロイ後の出力は以下のような内容が表示されます。CloudFormationの出力タブでも確認できます。
AWS IoT Greengrassのソフトウエアのデプロイ時に利用します。

```bash
Outputs:
CatMonitor.GreengrassComponentBucket = catmonitor-ggcomponentユニークなID
CatMonitor.GreengrassRoleAliasName = CatGatewayRoleAlias
CatMonitor.GreengrassTESRole = CatMonitor-CatGatewayTESRoleユニークなID
CatMonitor.GreengrassThingGroup = CatGateway
CatMonitor.IoTPolicyName = CatgayewayIoTPolicy
```

### Raspberry Piのセットアップ

Javaのインストール

```bash
sudo apt install -y default-jdk
```

cmakeのインストール(awsiotsdk用)

```bash
sudo apt install -y cmake
```

AWS IoT Greengrassのインストーラーを実行するためにクレデンシャルが必要です。十分な権限を持つRoleのクレデンシャルを指定します。

```bash
export AWS_ACCESS_KEY_ID=
export AWS_SECRET_ACCESS_KEY=
export AWS_SESSION_TOKEN=
export AWS_DEFAULT_REGION=ap-northeast-1
```

AWS IoT Greengrassのインストール

```bash
THING_NAME=CatGateway1
THING_GROUP_NAME=CatGateway
THING_POLICY_NAME=CatgayewayIoTPolicy
ROLE_NAME="CatMonitor.GreengrassTESRoleに出力されている値を指定"
ROLE_ALIAS=CatGatewayRoleAlias

curl -s https://d2s8p88vqu9w66.cloudfront.net/releases/greengrass-nucleus-latest.zip > greengrass-nucleus-latest.zip && unzip greengrass-nucleus-latest.zip -d GreengrassInstaller


sudo -E java -Droot="/greengrass/v2" \
-Dlog.store=FILE -jar ./GreengrassInstaller/lib/Greengrass.jar \
--aws-region $AWS_DEFAULT_REGION \
--thing-name $THING_NAME \
--thing-group-name $THING_GROUP_NAME \
--thing-policy-name $THING_POLICY_NAME \
--tes-role-name $ROLE_NAME \
--tes-role-alias-name $ROLE_ALIAS \
--component-default-user ggc_user:ggc_group \
--provision true \
--setup-system-service true
```

### AWS IoT Greengrassのコンポーネントを登録

[GDK](https://github.com/aws-greengrass/aws-greengrass-gdk-cli)を利用して登録しています。

`CatGateway1` のデバイスだけがArduino NESSO N1と接続して、バッテリーの情報を取得します。修正する場合は greengrass-component/recipe.yaml の 以下の部分を修正してください。

```yaml
        Setenv:
          DATA_COLLECT_THING_NAME: "CatGateway1"
```

```bash
BUCKET_NAME="CatMonitor.GreengrassComponentBucket に出力されていた値を指定"
gdk component build
gdk component publish --bucket $BUCKET_NAME
```
